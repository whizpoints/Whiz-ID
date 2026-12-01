import type { StateStorage } from 'zustand/middleware';

const DB_NAME = 'WhizPointID_Database';
const DB_VERSION = 2;
const STORE_NAME = 'keyval';
const PHOTOS_STORE = 'photos';

function hasElectronStorage(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.electronAPI?.storageReadJson) &&
    Boolean(window.electronAPI?.storageWriteJson)
  );
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME);
        }
        if (!req.result.objectStoreNames.contains(PHOTOS_STORE)) {
          req.result.createObjectStore(PHOTOS_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readLegacyIdbOrLocalStorage(
  name: string,
  legacyLocalStorageKey?: string
): Promise<string | null> {
  const db = await openDatabase();
  if (db) {
    const fromIdb = await new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(name);
        getReq.onsuccess = () => resolve(getReq.result != null ? String(getReq.result) : null);
        getReq.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (fromIdb != null) return fromIdb;
  }

  try {
    const direct = localStorage.getItem(name);
    if (direct != null) return direct;
    if (legacyLocalStorageKey) {
      const old = localStorage.getItem(legacyLocalStorageKey);
      if (old != null) return old;
    }
  } catch {
    // ignore
  }
  return null;
}

async function loadLegacyPhotoBlobs(keys: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (keys.length === 0) return result;
  const db = await openDatabase();
  if (!db || !db.objectStoreNames.contains(PHOTOS_STORE)) return result;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PHOTOS_STORE, 'readonly');
      const store = tx.objectStore(PHOTOS_STORE);
      let pending = keys.length;

      for (const k of keys) {
        const req = store.get(k);
        req.onsuccess = () => {
          if (typeof req.result === 'string') {
            result.set(k, req.result);
          }
          pending -= 1;
          if (pending === 0) resolve(result);
        };
        req.onerror = () => {
          pending -= 1;
          if (pending === 0) resolve(result);
        };
      }
    } catch {
      resolve(result);
    }
  });
}

/**
 * Stores a single student photo data URL in C:\ProgramData\whizid\photos (Electron)
 * or IndexedDB photos store (Web fallback) so batch JSON stays lightweight and cache-proof.
 */
export async function savePhotoBlob(key: string, dataUrl: string): Promise<void> {
  if (typeof window !== 'undefined' && window.electronAPI?.storageSavePhoto) {
    try {
      await window.electronAPI.storageSavePhoto(key, dataUrl);
      return;
    } catch {
      // fall through to IndexedDB
    }
  }

  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PHOTOS_STORE, 'readwrite');
      const store = tx.objectStore(PHOTOS_STORE);
      const req = store.put(dataUrl, key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Loads multiple photo data URLs from C:\ProgramData\whizid\photos (migrating any legacy IndexedDB photos on demand).
 */
export async function loadPhotoBlobs(keys: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (keys.length === 0) return result;

  if (typeof window !== 'undefined' && window.electronAPI?.storageLoadPhotos) {
    try {
      const diskPhotos = await window.electronAPI.storageLoadPhotos(keys);
      const missingKeys: string[] = [];
      for (const k of keys) {
        if (typeof diskPhotos[k] === 'string' && diskPhotos[k]) {
          result.set(k, diskPhotos[k]);
        } else {
          missingKeys.push(k);
        }
      }

      // Migrate any missing legacy IndexedDB photos onto C:\ProgramData\whizid\photos
      if (missingKeys.length > 0) {
        const legacy = await loadLegacyPhotoBlobs(missingKeys);
        for (const [k, dataUrl] of legacy.entries()) {
          result.set(k, dataUrl);
          void window.electronAPI.storageSavePhoto?.(k, dataUrl);
        }
      }
      return result;
    } catch {
      // fall back to IndexedDB
    }
  }

  return loadLegacyPhotoBlobs(keys);
}

export async function deletePhotoBlob(key: string): Promise<void> {
  if (typeof window !== 'undefined' && window.electronAPI?.storageDeletePhoto) {
    try {
      await window.electronAPI.storageDeletePhoto(key);
    } catch {
      // ignore
    }
  }

  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PHOTOS_STORE, 'readwrite');
      const store = tx.objectStore(PHOTOS_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Creates a Zustand-compatible StateStorage backed by C:\ProgramData\whizid\database
 * in Electron (immune to Chromium/user cache clears), with automatic one-time migration
 * from IndexedDB / legacy localStorage keys and Web IndexedDB fallback.
 */
export function createIndexedDBStorage(legacyLocalStorageKey?: string): StateStorage {
  return {
    getItem: async (name: string): Promise<string | null> => {
      if (hasElectronStorage() && window.electronAPI?.storageReadJson) {
        try {
          const fromDisk = await window.electronAPI.storageReadJson(name);
          if (fromDisk != null) {
            return fromDisk;
          }
          // One-time migration from legacy IndexedDB or localStorage into C:\ProgramData\whizid
          const legacy = await readLegacyIdbOrLocalStorage(name, legacyLocalStorageKey);
          if (legacy != null) {
            await window.electronAPI.storageWriteJson?.(name, legacy);
            return legacy;
          }
          return null;
        } catch {
          // fallback below
        }
      }

      return readLegacyIdbOrLocalStorage(name, legacyLocalStorageKey);
    },

    setItem: async (name: string, value: string): Promise<void> => {
      if (hasElectronStorage() && window.electronAPI?.storageWriteJson) {
        try {
          await window.electronAPI.storageWriteJson(name, value);
          return;
        } catch {
          // fallback below
        }
      }

      const db = await openDatabase();
      if (!db) {
        try {
          localStorage.setItem(name, value);
        } catch {
          // ignore quota error
        }
        return;
      }

      return new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const putReq = store.put(value, name);
          putReq.onsuccess = () => resolve();
          putReq.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    },

    removeItem: async (name: string): Promise<void> => {
      if (hasElectronStorage() && window.electronAPI?.storageRemoveJson) {
        try {
          await window.electronAPI.storageRemoveJson(name);
        } catch {
          // ignore
        }
      }

      const db = await openDatabase();
      if (!db) {
        try {
          localStorage.removeItem(name);
        } catch {
          // ignore
        }
        return;
      }

      return new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const delReq = store.delete(name);
          delReq.onsuccess = () => resolve();
          delReq.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    },
  };
}

/**
 * Estimates storage footprint across C:\ProgramData\whizid (Electron) and browser fallback caches.
 */
export async function getStorageDiagnostics(): Promise<{
  rootPath: string;
  defaultPath: string;
  isFallback: boolean;
  fallbackReason?: string;
  writable: boolean;
  indexedDbKeys: { key: string; bytes: number }[];
  photosCount: number;
  photosBytes: number;
  brandingBytes: number;
  recentFilesCount: number;
  localStorageBytes: number;
  totalBytes: number;
}> {
  let localStorageBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) {
        const v = localStorage.getItem(k) || '';
        localStorageBytes += (k.length + v.length) * 2;
      }
    }
  } catch {
    // ignore
  }

  if (typeof window !== 'undefined' && window.electronAPI?.storageGetInfo) {
    try {
      const info = await window.electronAPI.storageGetInfo();
      return {
        rootPath: info.rootPath,
        defaultPath: info.defaultPath,
        isFallback: info.isFallback,
        fallbackReason: info.fallbackReason,
        writable: info.writable,
        indexedDbKeys: info.databaseFiles,
        photosCount: info.photosCount,
        photosBytes: info.photosBytes,
        brandingBytes: info.brandingBytes,
        recentFilesCount: info.recentFilesCount,
        localStorageBytes,
        totalBytes: info.totalBytes,
      };
    } catch {
      // fall through
    }
  }

  const indexedDbKeys: { key: string; bytes: number }[] = [];
  let photosCount = 0;
  let photosBytes = 0;
  const db = await openDatabase();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            const valStr = typeof cursor.value === 'string' ? cursor.value : JSON.stringify(cursor.value || '');
            indexedDbKeys.push({
              key: String(cursor.key),
              bytes: valStr.length * 2,
            });
            cursor.continue();
          } else {
            resolve();
          }
        };
        cursorReq.onerror = () => resolve();
      } catch {
        resolve();
      }
    });

    if (db.objectStoreNames.contains(PHOTOS_STORE)) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(PHOTOS_STORE, 'readonly');
          const store = tx.objectStore(PHOTOS_STORE);
          const cursorReq = store.openCursor();
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (cursor) {
              photosCount += 1;
              const valStr = typeof cursor.value === 'string' ? cursor.value : '';
              photosBytes += valStr.length * 2;
              cursor.continue();
            } else {
              resolve();
            }
          };
          cursorReq.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
  }

  const idbTotal = indexedDbKeys.reduce((acc, item) => acc + item.bytes, 0) + photosBytes;
  return {
    rootPath: 'Browser IndexedDB (Web Mode)',
    defaultPath: 'C:\\ProgramData\\whizid',
    isFallback: true,
    writable: true,
    indexedDbKeys,
    photosCount,
    photosBytes,
    brandingBytes: 0,
    recentFilesCount: 0,
    localStorageBytes,
    totalBytes: localStorageBytes + idbTotal,
  };
}

/**
 * Migrates all legacy IndexedDB photos into C:\ProgramData\whizid\photos (used by Setup Wizard).
 */
export async function migrateLegacyPhotosToDisk(): Promise<number> {
  if (typeof window === 'undefined' || !window.electronAPI?.storageSavePhoto) {
    return 0;
  }
  const db = await openDatabase();
  if (!db || !db.objectStoreNames.contains(PHOTOS_STORE)) return 0;

  return new Promise((resolve) => {
    let migrated = 0;
    try {
      const tx = db.transaction(PHOTOS_STORE, 'readonly');
      const store = tx.objectStore(PHOTOS_STORE);
      const cursorReq = store.openCursor();
      const tasks: Promise<void>[] = [];
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          const key = String(cursor.key);
          const val = cursor.value;
          if (typeof val === 'string' && val) {
            migrated += 1;
            tasks.push(window.electronAPI!.storageSavePhoto!(key, val).then(() => {}));
          }
          cursor.continue();
        } else {
          Promise.all(tasks).then(() => resolve(migrated));
        }
      };
      cursorReq.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

/**
 * Completely wipes persistent disk storage, localStorage, and IndexedDB for a true Factory Reset.
 */
export async function clearAllAppStorage(): Promise<void> {
  if (typeof window !== 'undefined' && window.electronAPI?.storageClearAll) {
    try {
      await window.electronAPI.storageClearAll();
    } catch {
      // ignore
    }
  }

  try {
    localStorage.clear();
  } catch {
    // ignore
  }

  try {
    sessionStorage.clear();
  } catch {
    // ignore
  }

  const db = await openDatabase();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const storesToClear = [STORE_NAME];
        if (db.objectStoreNames.contains(PHOTOS_STORE)) storesToClear.push(PHOTOS_STORE);
        const tx = db.transaction(storesToClear, 'readwrite');
        for (const s of storesToClear) {
          tx.objectStore(s).clear();
        }
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        resolve();
      }
    });
  }

  if (typeof window !== 'undefined' && window.indexedDB) {
    await new Promise<void>((resolve) => {
      try {
        const delReq = window.indexedDB.deleteDatabase(DB_NAME);
        delReq.onsuccess = () => resolve();
        delReq.onerror = () => resolve();
        delReq.onblocked = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}
