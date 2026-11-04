import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import type { StudentRecord } from '@/services/cardRenderer';

export type StatusFilter = 'all' | 'valid' | 'failed' | 'pending';

export interface Batch {
  id: string;
  name: string;
  templateId?: string;
  templateName?: string;
  createdAt: string;
  photoDirectory: string | null;
  columns: string[];
  rows: StudentRecord[];
}

interface DataState {
  batches: Batch[];
  activeBatchId: string | null;
  columns: string[];
  rows: StudentRecord[];
  photoDirectory: string | null;
  activeRowIndex: number;
  searchQuery: string;
  statusFilter: StatusFilter;

  // Batch actions
  createBatch: (name: string, columns: string[], rows: StudentRecord[], templateId?: string, templateName?: string) => Batch;
  selectBatch: (id: string) => void;
  deleteBatch: (id: string) => void;
  renameBatch: (id: string, name: string) => void;
  assignTemplateToBatch: (batchId: string, templateId: string, templateName: string) => void;

  // Row actions
  setColumns: (columns: string[]) => void;
  setRows: (rows: StudentRecord[]) => void;
  addRow: (row: StudentRecord) => void;
  updateRow: (id: string, updates: Partial<StudentRecord>) => void;
  deleteRow: (id: string) => void;
  setPhotoDirectory: (dir: string | null) => void;
  setActiveRowIndex: (index: number) => void;
  setSearchQuery: (query: string) => void;
  setStatusFilter: (filter: StatusFilter) => void;

  // Single card adjustments
  updatePhotoAdjustments: (rowId: string, adjustments: { zoom: number; offsetX: number; offsetY: number }) => void;
  replacePhoto: (rowId: string, photoSrc: string) => void;
}

/**
 * High-capacity IndexedDB storage engine for Zustand persistence.
 * Prevents localStorage 5MB QuotaExceededError when saving full student batches with high-res photos.
 */
const indexedDBStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      try {
        return localStorage.getItem(name);
      } catch {
        return null;
      }
    }
    return new Promise((resolve) => {
      try {
        const req = window.indexedDB.open('WhizPointID_Database', 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains('keyval')) {
            req.result.createObjectStore('keyval');
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('keyval', 'readonly');
          const store = tx.objectStore('keyval');
          const getReq = store.get(name);
          getReq.onsuccess = () => {
            if (getReq.result != null) {
              resolve(getReq.result);
            } else {
              // Migration check: retrieve legacy localStorage if available
              try {
                const legacy = localStorage.getItem('data-storage');
                resolve(legacy ?? null);
              } catch {
                resolve(null);
              }
            }
          };
          getReq.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },
  setItem: async (name: string, value: string): Promise<void> => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      try {
        localStorage.setItem(name, value);
      } catch {}
      return;
    }
    return new Promise((resolve) => {
      try {
        const req = window.indexedDB.open('WhizPointID_Database', 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains('keyval')) {
            req.result.createObjectStore('keyval');
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('keyval', 'readwrite');
          const store = tx.objectStore('keyval');
          const putReq = store.put(value, name);
          putReq.onsuccess = () => resolve();
          putReq.onerror = () => resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },
  removeItem: async (name: string): Promise<void> => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      try {
        localStorage.removeItem(name);
      } catch {}
      return;
    }
    return new Promise((resolve) => {
      try {
        const req = window.indexedDB.open('WhizPointID_Database', 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains('keyval')) {
            req.result.createObjectStore('keyval');
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('keyval', 'readwrite');
          const store = tx.objectStore('keyval');
          const delReq = store.delete(name);
          delReq.onsuccess = () => resolve();
          delReq.onerror = () => resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },
};

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      batches: [],
      activeBatchId: null,
      columns: [],
      rows: [],
      photoDirectory: null,
      activeRowIndex: 0,
      searchQuery: '',
      statusFilter: 'all',

      createBatch: (name, columns, rows, templateId, templateName) => {
        const id = `batch_${Date.now()}`;
        const newBatch: Batch = {
          id,
          name: name.trim() || `Batch ${get().batches.length + 1}`,
          templateId,
          templateName,
          createdAt: new Date().toISOString(),
          photoDirectory: null,
          columns,
          rows,
        };

        set((state) => ({
          batches: [...state.batches, newBatch],
          activeBatchId: id,
          columns,
          rows,
          photoDirectory: null,
          activeRowIndex: 0,
        }));

        return newBatch;
      },

      selectBatch: (id) => {
        const batch = get().batches.find((b) => b.id === id);
        if (batch) {
          set({
            activeBatchId: id,
            columns: batch.columns,
            rows: batch.rows,
            photoDirectory: batch.photoDirectory,
            activeRowIndex: 0,
          });
        }
      },

      deleteBatch: (id) => {
        set((state) => {
          const remaining = state.batches.filter((b) => b.id !== id);
          const nextActive = remaining.length > 0 ? remaining[0] : null;
          return {
            batches: remaining,
            activeBatchId: nextActive ? nextActive.id : null,
            columns: nextActive ? nextActive.columns : [],
            rows: nextActive ? nextActive.rows : [],
            photoDirectory: nextActive ? nextActive.photoDirectory : null,
            activeRowIndex: 0,
          };
        });
      },

      renameBatch: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((state) => ({
          batches: state.batches.map((b) => (b.id === id ? { ...b, name: trimmed } : b)),
        }));
      },

      assignTemplateToBatch: (batchId, templateId, templateName) => {
        set((state) => ({
          batches: state.batches.map((b) =>
            b.id === batchId ? { ...b, templateId, templateName } : b
          ),
        }));
      },

      setColumns: (columns) => {
        set({ columns });
        const activeId = get().activeBatchId;
        if (activeId) {
          set((state) => ({
            batches: state.batches.map((b) => (b.id === activeId ? { ...b, columns } : b)),
          }));
        }
      },

      setRows: (rows) => {
        set({ rows, activeRowIndex: 0 });
        const activeId = get().activeBatchId;
        if (activeId) {
          set((state) => ({
            batches: state.batches.map((b) => (b.id === activeId ? { ...b, rows } : b)),
          }));
        }
      },

      addRow: (row) =>
        set((state) => {
          const newRows = [...state.rows, row];
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        }),

      updateRow: (id, updates) =>
        set((state) => {
          const newRows = state.rows.map((r) => (r.id === id ? { ...r, ...updates } : r));
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        }),

      deleteRow: (id) =>
        set((state) => {
          const newRows = state.rows.filter((r) => r.id !== id);
          const newIndex = Math.max(0, Math.min(state.activeRowIndex, newRows.length - 1));
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            activeRowIndex: newIndex,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        }),

      setPhotoDirectory: (dir) => {
        set({ photoDirectory: dir });
        const activeId = get().activeBatchId;
        if (activeId) {
          set((state) => ({
            batches: state.batches.map((b) => (b.id === activeId ? { ...b, photoDirectory: dir } : b)),
          }));
        }
      },

      setActiveRowIndex: (index) => set({ activeRowIndex: Math.max(0, index) }),
      setSearchQuery: (query) => set({ searchQuery: query }),
      setStatusFilter: (filter) => set({ statusFilter: filter }),

      updatePhotoAdjustments: (rowId, adjustments) => {
        set((state) => {
          const newRows = state.rows.map((r) =>
            r.id === rowId
              ? {
                  ...r,
                  photoAdjustments: {
                    ...(r.photoAdjustments || { zoom: 1, offsetX: 0, offsetY: 0 }),
                    ...adjustments,
                  },
                }
              : r
          );
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        });
      },

      replacePhoto: (rowId, photoSrc) => {
        set((state) => {
          const newRows = state.rows.map((r) =>
            r.id === rowId
              ? {
                  ...r,
                  photoSrc,
                  status: 'valid' as const,
                  failureReason: undefined,
                }
              : r
          );
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        });
      },
    }),
    {
      name: 'whizpoint-data-storage',
      storage: createJSONStorage(() => indexedDBStorage),
      partialize: (state) => ({
        batches: state.batches,
        activeBatchId: state.activeBatchId,
        columns: state.columns,
        rows: state.rows,
        photoDirectory: state.photoDirectory,
      }),
    }
  )
);
