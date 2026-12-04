import { app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { zipSync, unzipSync } from 'fflate';

export interface BrandingConfig {
  businessName: string;
  taglineOrContact: string;
  logoDataUrl: string | null;
  showFooterOnProof: boolean;
  defaultWatermarkEnabled: boolean;
  defaultWatermarkText: string;
  defaultWatermarkOpacity: number;
  setupCompleted: boolean;
  installedAt: string | null;
  updatedAt: string;
}

export interface RecentFileEntry {
  filePath: string;
  fileName: string;
  templateName: string;
  kind: 'wid' | 'whizbatch';
  lastOpenedAt: string;
  cardSize?: string;
  exists?: boolean;
  sizeBytes?: number;
}

export interface SetupState {
  completed: boolean;
  completedAt: string | null;
  version: string;
  storageRoot: string;
}

export interface PrintAuditEntry {
  timestamp: string;
  action: 'pdf_proof' | 'pdf_tray' | 'pdf_calibration' | 'direct_print';
  batchName: string;
  cardCount: number;
  filename?: string;
  printerName?: string;
  watermarked?: boolean;
}

export interface PersistentStorageInfo {
  rootPath: string;
  defaultPath: string;
  isFallback: boolean;
  fallbackReason?: string;
  writable: boolean;
  databaseFiles: { key: string; bytes: number }[];
  photosCount: number;
  photosBytes: number;
  brandingBytes: number;
  recentFilesCount: number;
  totalBytes: number;
}

const SUBDIRS = ['config', 'branding', 'database', 'photos', 'recovery', 'logs', 'exports'] as const;

const DEFAULT_BRANDING: BrandingConfig = {
  businessName: 'WhizPoint Studio',
  taglineOrContact: '',
  logoDataUrl: null,
  showFooterOnProof: true,
  defaultWatermarkEnabled: false,
  defaultWatermarkText: 'PROOF COPY — NOT FOR PRODUCTION',
  defaultWatermarkOpacity: 0.14,
  setupCompleted: false,
  installedAt: null,
  updatedAt: new Date().toISOString(),
};

function sanitizeKey(name: string): string {
  return String(name || 'default').replace(/[^a-zA-Z0-9_.-]/g, '_');
}

function getPointerFilePath(): string {
  return path.join(app.getPath('userData'), 'whizid-storage-root.json');
}

export function getDefaultProgramDataRoot(): string {
  if (process.platform === 'win32') {
    const programData = process.env.ProgramData || process.env.ALLUSERSPROFILE || 'C:\\ProgramData';
    return path.join(programData, 'whizid');
  }
  return path.join(app.getPath('appData'), 'whizid');
}

function ensureWritableDir(dirPath: string): { ok: boolean; error?: string } {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    for (const sub of SUBDIRS) {
      fs.mkdirSync(path.join(dirPath, sub), { recursive: true });
    }
    const probe = path.join(dirPath, 'config', `.write_probe_${process.pid}_${Date.now()}.tmp`);
    fs.writeFileSync(probe, 'ok', 'utf-8');
    fs.unlinkSync(probe);
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

let cachedRoot: { rootPath: string; isFallback: boolean; fallbackReason?: string } | null = null;

export function resolveStorageRoot(forceRefresh = false): {
  rootPath: string;
  defaultPath: string;
  isFallback: boolean;
  fallbackReason?: string;
} {
  const defaultPath = getDefaultProgramDataRoot();
  if (cachedRoot && !forceRefresh) {
    return { ...cachedRoot, defaultPath };
  }

  let candidate = defaultPath;
  try {
    const pointerPath = getPointerFilePath();
    if (fs.existsSync(pointerPath)) {
      const parsed = JSON.parse(fs.readFileSync(pointerPath, 'utf-8'));
      if (parsed?.customRoot && typeof parsed.customRoot === 'string' && parsed.customRoot.trim()) {
        candidate = path.resolve(parsed.customRoot.trim());
      }
    }
  } catch {
    // Ignore pointer read errors
  }

  const check = ensureWritableDir(candidate);
  if (check.ok) {
    cachedRoot = { rootPath: candidate, isFallback: false };
    return { ...cachedRoot, defaultPath };
  }

  // Fallback to per-user LocalAppData / userData only if ProgramData is locked down
  const localFallback = process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'whizid')
    : path.join(app.getPath('userData'), 'whizid-data');

  ensureWritableDir(localFallback);
  cachedRoot = {
    rootPath: localFallback,
    isFallback: true,
    fallbackReason: check.error || 'Primary ProgramData folder is not writable',
  };
  return { ...cachedRoot, defaultPath };
}

export function setCustomStorageRoot(newPath: string | null): {
  rootPath: string;
  defaultPath: string;
  isFallback: boolean;
  fallbackReason?: string;
} {
  const pointerPath = getPointerFilePath();
  fs.mkdirSync(path.dirname(pointerPath), { recursive: true });

  if (!newPath || !newPath.trim()) {
    if (fs.existsSync(pointerPath)) {
      fs.unlinkSync(pointerPath);
    }
  } else {
    const resolved = path.resolve(newPath.trim());
    const check = ensureWritableDir(resolved);
    if (!check.ok) {
      throw new Error(`Cannot write to folder "${resolved}": ${check.error}`);
    }
    fs.writeFileSync(pointerPath, JSON.stringify({ customRoot: resolved }, null, 2), 'utf-8');
  }

  return resolveStorageRoot(true);
}

async function atomicWriteText(targetPath: string, content: string): Promise<void> {
  await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  await fs.promises.writeFile(tmpPath, content, 'utf-8');
  await fs.promises.rename(tmpPath, targetPath);
}

async function atomicWriteBuffer(targetPath: string, buf: Buffer): Promise<void> {
  await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  await fs.promises.writeFile(tmpPath, buf);
  await fs.promises.rename(tmpPath, targetPath);
}

export async function readStoreJson(storeName: string): Promise<string | null> {
  const { rootPath } = resolveStorageRoot();
  const filePath = path.join(rootPath, 'database', `${sanitizeKey(storeName)}.json`);
  try {
    if (!fs.existsSync(filePath)) return null;
    return await fs.promises.readFile(filePath, 'utf-8');
  } catch {
    return null;
  }
}

export async function writeStoreJson(storeName: string, value: string): Promise<void> {
  const { rootPath } = resolveStorageRoot();
  const filePath = path.join(rootPath, 'database', `${sanitizeKey(storeName)}.json`);
  await atomicWriteText(filePath, value);
}

export async function removeStoreJson(storeName: string): Promise<void> {
  const { rootPath } = resolveStorageRoot();
  const filePath = path.join(rootPath, 'database', `${sanitizeKey(storeName)}.json`);
  try {
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }
  } catch {
    // ignore
  }
}

function storeBinaryPath(storeName: string): string {
  const { rootPath } = resolveStorageRoot();
  return path.join(rootPath, 'database', `${sanitizeKey(storeName)}.bin`);
}

export async function readStoreBinary(storeName: string): Promise<Buffer | null> {
  const filePath = storeBinaryPath(storeName);
  try {
    if (!fs.existsSync(filePath)) return null;
    return await fs.promises.readFile(filePath);
  } catch {
    return null;
  }
}

export async function writeStoreBinary(storeName: string, value: Buffer): Promise<void> {
  await atomicWriteBuffer(storeBinaryPath(storeName), value);
}

export async function removeStoreBinary(storeName: string): Promise<void> {
  const filePath = storeBinaryPath(storeName);
  try {
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }
  } catch {
    // ignore
  }
}

/**
 * The license blob is sealed to this machine and must never travel inside a
 * user backup — a restored backup would otherwise carry the key and lease to
 * another PC (or leak them in a shared archive).
 */
function isLicenseStorePath(relPath: string): boolean {
  const normalized = relPath.replace(/\\/g, '/').toLowerCase();
  return /^database\/license\.(json|bin)$/.test(normalized);
}

function parseDataUrl(dataUrl: string): { mime: string; ext: string; buffer: Buffer } | null {
  const m = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  const ext = mime.includes('png')
    ? 'png'
    : mime.includes('webp')
    ? 'webp'
    : mime.includes('svg')
    ? 'svg'
    : mime.includes('gif')
    ? 'gif'
    : 'jpg';
  return {
    mime,
    ext,
    buffer: Buffer.from(m[2], 'base64'),
  };
}

function mimeFromExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case '.png': return 'image/png';
    case '.webp': return 'image/webp';
    case '.svg': return 'image/svg+xml';
    case '.gif': return 'image/gif';
    default: return 'image/jpeg';
  }
}

export async function savePhotoFile(key: string, dataUrl: string): Promise<void> {
  const { rootPath } = resolveStorageRoot();
  const photosDir = path.join(rootPath, 'photos');
  const safe = sanitizeKey(key);
  const parsed = parseDataUrl(dataUrl);

  if (parsed) {
    // Clean up any older extension for this key
    for (const oldExt of ['png', 'jpg', 'jpeg', 'webp', 'txt']) {
      if (oldExt !== parsed.ext) {
        const oldPath = path.join(photosDir, `${safe}.${oldExt}`);
        if (fs.existsSync(oldPath)) {
          await fs.promises.unlink(oldPath).catch(() => {});
        }
      }
    }
    await atomicWriteBuffer(path.join(photosDir, `${safe}.${parsed.ext}`), parsed.buffer);
  } else {
    await atomicWriteText(path.join(photosDir, `${safe}.txt`), dataUrl);
  }
}

export async function loadPhotoFiles(keys: string[]): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  if (!keys.length) return result;

  const { rootPath } = resolveStorageRoot();
  const photosDir = path.join(rootPath, 'photos');

  await Promise.all(
    keys.map(async (key) => {
      const safe = sanitizeKey(key);
      for (const ext of ['jpg', 'png', 'webp', 'jpeg']) {
        const p = path.join(photosDir, `${safe}.${ext}`);
        if (fs.existsSync(p)) {
          try {
            const buf = await fs.promises.readFile(p);
            result[key] = `data:${mimeFromExt(`.${ext}`)};base64,${buf.toString('base64')}`;
            return;
          } catch {
            // continue
          }
        }
      }
      const txtPath = path.join(photosDir, `${safe}.txt`);
      if (fs.existsSync(txtPath)) {
        try {
          result[key] = await fs.promises.readFile(txtPath, 'utf-8');
        } catch {
          // ignore
        }
      }
    })
  );

  return result;
}

export async function deletePhotoFile(key: string): Promise<void> {
  const { rootPath } = resolveStorageRoot();
  const photosDir = path.join(rootPath, 'photos');
  const safe = sanitizeKey(key);
  for (const ext of ['png', 'jpg', 'jpeg', 'webp', 'txt']) {
    const p = path.join(photosDir, `${safe}.${ext}`);
    if (fs.existsSync(p)) {
      await fs.promises.unlink(p).catch(() => {});
    }
  }
}

export async function readBrandingConfig(): Promise<BrandingConfig> {
  const { rootPath } = resolveStorageRoot();
  const brandingFile = path.join(rootPath, 'branding', 'branding.json');
  try {
    if (!fs.existsSync(brandingFile)) {
      return { ...DEFAULT_BRANDING };
    }
    const raw = JSON.parse(await fs.promises.readFile(brandingFile, 'utf-8')) as Partial<BrandingConfig>;
    let logoDataUrl: string | null = raw.logoDataUrl || null;

    if (!logoDataUrl) {
      for (const ext of ['png', 'jpg', 'webp', 'svg']) {
        const logoPath = path.join(rootPath, 'branding', `logo.${ext}`);
        if (fs.existsSync(logoPath)) {
          const buf = await fs.promises.readFile(logoPath);
          logoDataUrl = `data:${mimeFromExt(`.${ext}`)};base64,${buf.toString('base64')}`;
          break;
        }
      }
    }

    return {
      ...DEFAULT_BRANDING,
      ...raw,
      logoDataUrl,
    };
  } catch {
    return { ...DEFAULT_BRANDING };
  }
}

export async function saveBrandingConfig(updates: Partial<BrandingConfig>): Promise<BrandingConfig> {
  const { rootPath } = resolveStorageRoot();
  const brandingDir = path.join(rootPath, 'branding');
  await fs.promises.mkdir(brandingDir, { recursive: true });

  const current = await readBrandingConfig();
  const merged: BrandingConfig = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  // Persist logo both as standalone image file (branding/logo.<ext>) and reference
  if (updates.logoDataUrl !== undefined) {
    for (const ext of ['png', 'jpg', 'jpeg', 'webp', 'svg']) {
      const oldLogo = path.join(brandingDir, `logo.${ext}`);
      if (fs.existsSync(oldLogo)) {
        await fs.promises.unlink(oldLogo).catch(() => {});
      }
    }

    if (updates.logoDataUrl) {
      const parsed = parseDataUrl(updates.logoDataUrl);
      if (parsed) {
        await atomicWriteBuffer(path.join(brandingDir, `logo.${parsed.ext}`), parsed.buffer);
      }
    }
  }

  // Keep branding.json lightweight by storing logoFilename metadata + dataUrl
  await atomicWriteText(path.join(brandingDir, 'branding.json'), JSON.stringify(merged, null, 2));
  return merged;
}

export async function readSetupState(): Promise<SetupState> {
  const { rootPath } = resolveStorageRoot();
  const setupPath = path.join(rootPath, 'config', 'setup-state.json');
  try {
    if (!fs.existsSync(setupPath)) {
      return {
        completed: false,
        completedAt: null,
        version: app.getVersion(),
        storageRoot: rootPath,
      };
    }
    const parsed = JSON.parse(await fs.promises.readFile(setupPath, 'utf-8'));
    return {
      completed: Boolean(parsed.completed),
      completedAt: parsed.completedAt || null,
      version: parsed.version || app.getVersion(),
      storageRoot: parsed.storageRoot || rootPath,
    };
  } catch {
    return {
      completed: false,
      completedAt: null,
      version: app.getVersion(),
      storageRoot: rootPath,
    };
  }
}

export async function writeSetupState(completed: boolean): Promise<SetupState> {
  const { rootPath } = resolveStorageRoot();
  const setupPath = path.join(rootPath, 'config', 'setup-state.json');
  const next: SetupState = {
    completed,
    completedAt: completed ? new Date().toISOString() : null,
    version: app.getVersion(),
    storageRoot: rootPath,
  };
  await atomicWriteText(setupPath, JSON.stringify(next, null, 2));
  return next;
}

export async function readRecentFiles(): Promise<RecentFileEntry[]> {
  const { rootPath } = resolveStorageRoot();
  const recentPath = path.join(rootPath, 'config', 'recent-files.json');
  try {
    if (!fs.existsSync(recentPath)) return [];
    const list = JSON.parse(await fs.promises.readFile(recentPath, 'utf-8')) as RecentFileEntry[];
    if (!Array.isArray(list)) return [];
    return list.map((item) => {
      const exists = Boolean(item.filePath && fs.existsSync(item.filePath));
      let sizeBytes: number | undefined;
      if (exists) {
        try {
          sizeBytes = fs.statSync(item.filePath).size;
        } catch {
          // ignore
        }
      }
      return { ...item, exists, sizeBytes };
    });
  } catch {
    return [];
  }
}

export async function addRecentFile(entry: Omit<RecentFileEntry, 'exists' | 'sizeBytes'>): Promise<RecentFileEntry[]> {
  const { rootPath } = resolveStorageRoot();
  const recentPath = path.join(rootPath, 'config', 'recent-files.json');
  const existing = await readRecentFiles();
  const normTarget = path.resolve(entry.filePath).toLowerCase();

  const filtered = existing.filter(
    (item) => path.resolve(item.filePath).toLowerCase() !== normTarget
  );

  const nextList = [
    {
      filePath: path.resolve(entry.filePath),
      fileName: entry.fileName || path.basename(entry.filePath),
      templateName: entry.templateName || path.basename(entry.filePath),
      kind: entry.kind,
      lastOpenedAt: entry.lastOpenedAt || new Date().toISOString(),
      cardSize: entry.cardSize,
    },
    ...filtered,
  ].slice(0, 20);

  await atomicWriteText(recentPath, JSON.stringify(nextList, null, 2));
  try {
    app.addRecentDocument(path.resolve(entry.filePath));
  } catch {
    // ignore
  }
  return readRecentFiles();
}

export async function removeRecentFile(filePath: string): Promise<RecentFileEntry[]> {
  const { rootPath } = resolveStorageRoot();
  const recentPath = path.join(rootPath, 'config', 'recent-files.json');
  const existing = await readRecentFiles();
  const normTarget = path.resolve(filePath).toLowerCase();
  const nextList = existing
    .filter((item) => path.resolve(item.filePath).toLowerCase() !== normTarget)
    .map(({ exists: _e, sizeBytes: _s, ...rest }) => rest);
  await atomicWriteText(recentPath, JSON.stringify(nextList, null, 2));
  return readRecentFiles();
}

export async function clearRecentFiles(): Promise<RecentFileEntry[]> {
  const { rootPath } = resolveStorageRoot();
  const recentPath = path.join(rootPath, 'config', 'recent-files.json');
  await atomicWriteText(recentPath, '[]');
  return [];
}

export async function saveRecoverySnapshot(widJson: string): Promise<void> {
  const { rootPath } = resolveStorageRoot();
  const recPath = path.join(rootPath, 'recovery', 'autosave-template.wid');
  await atomicWriteText(recPath, widJson);
}

export async function loadRecoverySnapshot(): Promise<string | null> {
  const { rootPath } = resolveStorageRoot();
  const recPath = path.join(rootPath, 'recovery', 'autosave-template.wid');
  try {
    if (!fs.existsSync(recPath)) return null;
    return await fs.promises.readFile(recPath, 'utf-8');
  } catch {
    return null;
  }
}

export async function clearRecoverySnapshot(): Promise<void> {
  const { rootPath } = resolveStorageRoot();
  const recPath = path.join(rootPath, 'recovery', 'autosave-template.wid');
  try {
    if (fs.existsSync(recPath)) {
      await fs.promises.unlink(recPath);
    }
  } catch {
    // ignore
  }
}

export async function appendPrintAuditLog(entry: PrintAuditEntry): Promise<void> {
  const { rootPath } = resolveStorageRoot();
  const logPath = path.join(rootPath, 'logs', 'print-history.jsonl');
  await fs.promises.mkdir(path.dirname(logPath), { recursive: true });
  await fs.promises.appendFile(logPath, JSON.stringify(entry) + '\n', 'utf-8');
}

export async function readPrintAuditLogs(limit = 50): Promise<PrintAuditEntry[]> {
  const { rootPath } = resolveStorageRoot();
  const logPath = path.join(rootPath, 'logs', 'print-history.jsonl');
  try {
    if (!fs.existsSync(logPath)) return [];
    const text = await fs.promises.readFile(logPath, 'utf-8');
    const lines = text.trim().split('\n').filter(Boolean);
    return lines
      .slice(-limit)
      .reverse()
      .map((line) => JSON.parse(line) as PrintAuditEntry);
  } catch {
    return [];
  }
}

export async function getPersistentStorageInfo(): Promise<PersistentStorageInfo> {
  const resolved = resolveStorageRoot();
  const { rootPath, defaultPath, isFallback, fallbackReason } = resolved;

  const databaseFiles: { key: string; bytes: number }[] = [];
  const dbDir = path.join(rootPath, 'database');
  if (fs.existsSync(dbDir)) {
    for (const file of fs.readdirSync(dbDir)) {
      const full = path.join(dbDir, file);
      const st = fs.statSync(full);
      if (st.isFile()) {
        databaseFiles.push({ key: file.replace(/\.json$/i, ''), bytes: st.size });
      }
    }
  }

  let photosCount = 0;
  let photosBytes = 0;
  const photosDir = path.join(rootPath, 'photos');
  if (fs.existsSync(photosDir)) {
    for (const file of fs.readdirSync(photosDir)) {
      const full = path.join(photosDir, file);
      const st = fs.statSync(full);
      if (st.isFile()) {
        photosCount += 1;
        photosBytes += st.size;
      }
    }
  }

  let brandingBytes = 0;
  const brandingDir = path.join(rootPath, 'branding');
  if (fs.existsSync(brandingDir)) {
    for (const file of fs.readdirSync(brandingDir)) {
      const full = path.join(brandingDir, file);
      const st = fs.statSync(full);
      if (st.isFile()) brandingBytes += st.size;
    }
  }

  const recentFiles = await readRecentFiles();
  const dbBytes = databaseFiles.reduce((acc, item) => acc + item.bytes, 0);

  return {
    rootPath,
    defaultPath,
    isFallback,
    fallbackReason,
    writable: ensureWritableDir(rootPath).ok,
    databaseFiles,
    photosCount,
    photosBytes,
    brandingBytes,
    recentFilesCount: recentFiles.length,
    totalBytes: dbBytes + photosBytes + brandingBytes,
  };
}

export async function clearPersistentStorage(): Promise<void> {
  const { rootPath } = resolveStorageRoot();
  for (const sub of ['database', 'photos', 'recovery']) {
    const dir = path.join(rootPath, sub);
    if (fs.existsSync(dir)) {
      for (const file of fs.readdirSync(dir)) {
        await fs.promises.unlink(path.join(dir, file)).catch(() => {});
      }
    }
  }
}

export async function exportFullBackupZip(destPath: string): Promise<{ filesCount: number; bytes: number }> {
  const { rootPath } = resolveStorageRoot();
  const entries: Record<string, Uint8Array> = {};

  const walk = (dir: string, relBase: string) => {
    if (!fs.existsSync(dir)) return;
    for (const item of fs.readdirSync(dir)) {
      const full = path.join(dir, item);
      const rel = relBase ? `${relBase}/${item}` : item;
      const st = fs.statSync(full);
      if (st.isDirectory()) {
        walk(full, rel);
      } else if (
        st.isFile() &&
        !item.endsWith('.tmp') &&
        !isLicenseStorePath(rel)
      ) {
        entries[rel] = new Uint8Array(fs.readFileSync(full));
      }
    }
  };

  for (const sub of ['config', 'branding', 'database', 'photos', 'logs']) {
    walk(path.join(rootPath, sub), sub);
  }

  const zipped = zipSync(entries, { level: 6 });
  await atomicWriteBuffer(destPath, Buffer.from(zipped));
  return { filesCount: Object.keys(entries).length, bytes: zipped.length };
}

export async function importFullBackupZip(srcPath: string): Promise<{ filesRestored: number }> {
  const { rootPath } = resolveStorageRoot();
  const raw = new Uint8Array(await fs.promises.readFile(srcPath));
  const entries = unzipSync(raw);
  let count = 0;

  for (const [relPath, bytes] of Object.entries(entries)) {
    const cleanRel = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!cleanRel || cleanRel.includes('..')) continue;
    if (isLicenseStorePath(cleanRel)) continue;
    const target = path.resolve(rootPath, cleanRel);
    if (!target.toLowerCase().startsWith(path.resolve(rootPath).toLowerCase() + path.sep)) continue;
    await atomicWriteBuffer(target, Buffer.from(bytes));
    count += 1;
  }

  return { filesRestored: count };
}
