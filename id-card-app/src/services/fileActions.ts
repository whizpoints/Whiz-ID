import { useDesignStore } from '@/store/useDesignStore';
import { useDataStore } from '@/store/useDataStore';
import { useBrandingStore } from '@/store/useBrandingStore';
import {
  buildPortableWidPayload,
  serializePortableWid,
  importWhizBatchArchive,
} from '@/services/packageService';
import type { RecentFileEntry } from '@/types/electron';

function uint8ToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function basenameWithoutExt(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  const base = parts[parts.length - 1] || filePath;
  return base.replace(/\.(wid|whizbatch)$/i, '');
}

function basenameOnly(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}

export async function saveDesignToPath(targetPath: string): Promise<{
  ok: boolean;
  filePath: string;
  sizeKb: string;
  isCompressed: boolean;
}> {
  const store = useDesignStore.getState();
  const baseName = basenameWithoutExt(targetPath);
  const effectiveName =
    !store.templateName || store.templateName === 'Untitled Template'
      ? baseName
      : store.templateName;

  const front = store.activeSide === 'front' ? store.nodes : store.frontNodes;
  const back = store.activeSide === 'back' ? store.nodes : store.backNodes;

  const payload = await buildPortableWidPayload({
    templateName: effectiveName,
    cardWidth: store.cardWidth,
    cardHeight: store.cardHeight,
    frontBackground: store.frontBackground,
    backBackground: store.backBackground,
    nodes: front,
    backNodes: back,
  });

  const { bytes, isCompressed } = serializePortableWid(payload);
  const sizeKb = (bytes.length / 1024).toFixed(1);

  if (window.electronAPI?.writeFileBase64) {
    await window.electronAPI.writeFileBase64(targetPath, uint8ToBase64(bytes));
  } else if (window.electronAPI?.writeFile) {
    await window.electronAPI.writeFile(targetPath, bytes);
  } else {
    throw new Error('Native file system API unavailable');
  }

  store.saveTemplate(effectiveName);
  store.markSaved(targetPath);
  void window.electronAPI?.recoveryClear?.();

  await useBrandingStore.getState().addRecentFile({
    filePath: targetPath,
    fileName: basenameOnly(targetPath),
    templateName: effectiveName,
    kind: 'wid',
    lastOpenedAt: new Date().toISOString(),
    cardSize: `${store.cardWidth}×${store.cardHeight}mm`,
  });

  return { ok: true, filePath: targetPath, sizeKb, isCompressed };
}

export async function saveDesignInteractive(forceSaveAs = false): Promise<{
  saved: boolean;
  canceled?: boolean;
  filePath?: string;
  message: string;
}> {
  const store = useDesignStore.getState();

  if (typeof window !== 'undefined' && window.electronAPI) {
    if (!forceSaveAs && store.currentFilePath) {
      const res = await saveDesignToPath(store.currentFilePath);
      return {
        saved: true,
        filePath: res.filePath,
        message: `Saved ${basenameOnly(res.filePath)} (${res.sizeKb} KB)`,
      };
    }

    const suggested = `${(store.templateName || 'ID_Template').replace(/[^a-zA-Z0-9_-]/g, '_')}.wid`;
    const dialogRes = await window.electronAPI.showSaveDialog({
      title: forceSaveAs ? 'Save Template As (.wid)' : 'Save Template (.wid)',
      defaultPath: store.currentFilePath || suggested,
      filters: [{ name: 'WhizPoint ID Layout (*.wid)', extensions: ['wid'] }],
    });

    if (dialogRes.canceled || !dialogRes.filePath) {
      return { saved: false, canceled: true, message: 'Save canceled' };
    }

    const res = await saveDesignToPath(dialogRes.filePath);
    return {
      saved: true,
      filePath: res.filePath,
      message: `Saved to ${res.filePath} (${res.sizeKb} KB)`,
    };
  }

  // Web browser fallback
  const savedTpl = store.saveTemplate(store.templateName);
  if (forceSaveAs) {
    const front = store.activeSide === 'front' ? store.nodes : store.frontNodes;
    const back = store.activeSide === 'back' ? store.nodes : store.backNodes;
    const payload = await buildPortableWidPayload({
      templateName: savedTpl.name,
      cardWidth: store.cardWidth,
      cardHeight: store.cardHeight,
      frontBackground: store.frontBackground,
      backBackground: store.backBackground,
      nodes: front,
      backNodes: back,
    });
    const { bytes, isCompressed } = serializePortableWid(payload);
    const blobBytes = new Uint8Array(bytes.byteLength);
    blobBytes.set(bytes);
    const blob = new Blob([blobBytes], {
      type: isCompressed ? 'application/gzip' : 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${savedTpl.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.wid`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return { saved: true, message: `Saved "${savedTpl.name}"` };
}

export async function openFileFromPath(filePath: string): Promise<{
  ok: boolean;
  kind?: 'wid' | 'whizbatch';
  message: string;
}> {
  if (!window.electronAPI?.readFileBase64) {
    return { ok: false, message: 'Native file open requires desktop mode' };
  }

  const b64 = await window.electronAPI.readFileBase64(filePath);
  const bytes = base64ToUint8(b64);
  const lower = filePath.toLowerCase();

  if (lower.endsWith('.whizbatch')) {
    const imported = importWhizBatchArchive(bytes);
    let assignedTplId: string | undefined;
    let assignedTplName: string | undefined;
    if (imported.template) {
      const ds = useDesignStore.getState();
      ds.loadFromWid(imported.template, null);
      const saved = ds.saveTemplate(imported.template.templateName);
      assignedTplId = saved.id;
      assignedTplName = saved.name;
    }
    useDataStore
      .getState()
      .createBatch(imported.batchName, imported.columns, imported.rows, assignedTplId, assignedTplName);

    await useBrandingStore.getState().addRecentFile({
      filePath,
      fileName: basenameOnly(filePath),
      templateName: imported.batchName,
      kind: 'whizbatch',
      lastOpenedAt: new Date().toISOString(),
    });

    return {
      ok: true,
      kind: 'whizbatch',
      message: `Opened batch "${imported.batchName}" (${imported.rows.length} records)`,
    };
  }

  const ds = useDesignStore.getState();
  const loaded = ds.loadFromWid(bytes, filePath);
  if (!loaded) {
    return { ok: false, message: 'Invalid or corrupted .wid template file' };
  }

  const updatedState = useDesignStore.getState();
  await useBrandingStore.getState().addRecentFile({
    filePath,
    fileName: basenameOnly(filePath),
    templateName: updatedState.templateName,
    kind: 'wid',
    lastOpenedAt: new Date().toISOString(),
    cardSize: `${updatedState.cardWidth}×${updatedState.cardHeight}mm`,
  });

  return {
    ok: true,
    kind: 'wid',
    message: `Opened "${updatedState.templateName}"`,
  };
}

export async function browseAndOpenFile(): Promise<{
  ok: boolean;
  canceled?: boolean;
  kind?: 'wid' | 'whizbatch';
  message: string;
}> {
  if (!window.electronAPI?.showOpenFileDialog) {
    return { ok: false, message: 'Use file picker fallback' };
  }
  const res = await window.electronAPI.showOpenFileDialog({
    title: 'Open WhizPoint ID File (.wid / .whizbatch)',
    properties: ['openFile'],
    filters: [
      { name: 'WhizPoint ID Files (*.wid, *.whizbatch)', extensions: ['wid', 'whizbatch'] },
      { name: 'ID Template (*.wid)', extensions: ['wid'] },
      { name: 'Batch Package (*.whizbatch)', extensions: ['whizbatch'] },
    ],
  });
  if (res.canceled || !res.filePaths?.[0]) {
    return { ok: false, canceled: true, message: 'Open canceled' };
  }
  return openFileFromPath(res.filePaths[0]);
}

export async function openRecentEntry(entry: RecentFileEntry): Promise<{
  ok: boolean;
  kind?: 'wid' | 'whizbatch';
  message: string;
}> {
  try {
    return await openFileFromPath(entry.filePath);
  } catch (err: any) {
    return {
      ok: false,
      message: `Could not open ${entry.fileName}: ${err?.message || 'File may have moved or been deleted'}`,
    };
  }
}
