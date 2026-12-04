import { app, BrowserWindow, ipcMain, dialog, shell, nativeImage, NativeImage, OpenDialogOptions, SaveDialogOptions } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as crypto from 'crypto';
import { fileURLToPath, pathToFileURL } from 'url';
import {
  resolveStorageRoot,
  setCustomStorageRoot,
  readStoreJson,
  writeStoreJson,
  removeStoreJson,
  savePhotoFile,
  loadPhotoFiles,
  deletePhotoFile,
  readBrandingConfig,
  saveBrandingConfig,
  readSetupState,
  writeSetupState,
  readRecentFiles,
  addRecentFile,
  removeRecentFile,
  clearRecentFiles,
  saveRecoverySnapshot,
  loadRecoverySnapshot,
  clearRecoverySnapshot,
  appendPrintAuditLog,
  readPrintAuditLogs,
  getPersistentStorageInfo,
  clearPersistentStorage,
  exportFullBackupZip,
  importFullBackupZip,
  type BrandingConfig,
  type RecentFileEntry,
  type PrintAuditEntry,
} from './storageManager.js';
import {
  activateWithKey,
  deactivateCurrentPc,
  getLicenseMachineInfo,
  getLicenseStatus,
  refreshLicense,
} from './licenseManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isDev = process.env.NODE_ENV === 'development';
const hasSetupArg = process.argv.some((a) => a === '--setup' || a === '--first-install');
let isDocumentDirty = false;
let forceCloseApproved = false;

// Ensure persistent storage root (C:\ProgramData\whizid on Windows) is initialized on boot
const initialStorage = resolveStorageRoot();

// Track directories/files explicitly authorized by user dialogs or opened via OS file associations
const authorizedRoots = new Set<string>([
  path.resolve(app.getPath('temp')),
  path.resolve(app.getPath('downloads')),
  path.resolve(app.getPath('documents')),
  path.resolve(app.getPath('desktop')),
  path.resolve(initialStorage.rootPath),
]);

const authorizePath = (p: string) => {
  const resolved = path.resolve(p);
  authorizedRoots.add(resolved);
  authorizedRoots.add(path.dirname(resolved));
};

const isPathAuthorized = (resolved: string): boolean => {
  const norm = resolved.toLowerCase();
  for (const root of authorizedRoots) {
    const rootNorm = root.toLowerCase();
    if (norm === rootNorm || norm.startsWith(rootNorm + path.sep)) {
      return true;
    }
  }
  return false;
};

export interface PendingExternalOpen {
  kind: 'file' | 'url';
  target: string;
}

const pendingExternalOpens: PendingExternalOpen[] = [];

function enqueueOrDispatchOpen(item: PendingExternalOpen) {
  if (item.kind === 'file') {
    if (!fs.existsSync(item.target)) return;
    authorizePath(item.target);
  }
  const win = BrowserWindow.getAllWindows()[0];
  if (win && !win.isDestroyed()) {
    win.webContents.send('app:external-open', item);
  } else {
    pendingExternalOpens.push(item);
  }
}

function scanArgvForExternalOpens(argv: string[]) {
  for (const arg of argv) {
    if (!arg || arg.startsWith('-')) continue;
    const lower = arg.toLowerCase();
    if (lower.startsWith('whizid://')) {
      enqueueOrDispatchOpen({ kind: 'url', target: arg });
    } else if (lower.endsWith('.wid') || lower.endsWith('.whizbatch') || lower.endsWith('.whizcal')) {
      enqueueOrDispatchOpen({ kind: 'file', target: path.resolve(arg) });
    }
  }
}

// Ensure single instance for file associations & whizid:// links
const gotSingleInstanceLock = isDev ? true : app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else if (!isDev) {
  app.on('second-instance', (_event, commandLine) => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
    scanArgvForExternalOpens(commandLine);
  });
}

scanArgvForExternalOpens(process.argv);

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  enqueueOrDispatchOpen({ kind: 'file', target: path.resolve(filePath) });
});

app.on('open-url', (event, url) => {
  event.preventDefault();
  enqueueOrDispatchOpen({ kind: 'url', target: url });
});

// Set application identity & register custom URL protocol
app.setName('WhizPoint ID');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.whizpoint.idmaker');
}
try {
  app.setAsDefaultProtocolClient('whizid');
} catch {
  // Ignored in dev if binary path cannot register
}
// Enable Chromium native hardware-accelerated Shape Detection API (FaceDetector)
app.commandLine.appendSwitch('enable-blink-features', 'ShapeDetection');

// Function to resolve brand icon (prefer high-resolution logo.png, then favicon.ico)
function getAppIcon(): NativeImage | undefined {
  const possiblePaths = [
    path.join(__dirname, '../public/logo.png'),
    path.join(app.getAppPath(), 'public/logo.png'),
    path.join(process.cwd(), 'public/logo.png'),
    path.join(__dirname, '../public/favicon.ico'),
    path.join(app.getAppPath(), 'public/favicon.ico'),
    path.join(process.cwd(), 'public/favicon.ico'),
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      try {
        const img = nativeImage.createFromPath(p);
        if (!img.isEmpty()) {
          return img;
        }
      } catch (err) {
        console.warn('Failed to load icon from', p, err);
      }
    }
  }
  return undefined;
}

// Active folder watcher and LAN share server
let activeDirWatcher: fs.FSWatcher | null = null;
let watchDebounceTimer: NodeJS.Timeout | null = null;
let lanShareServer: http.Server | null = null;

function getLocalLanIp(): string {
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal && !info.address.startsWith('169.254.')) {
        return info.address;
      }
    }
  }
  return '127.0.0.1';
}

// Register IPC handlers outside createWindow to avoid duplicate listeners
function registerIpcHandlers() {
  // Frameless Bar controls
  ipcMain.on('window-minimize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    win?.minimize();
  });

  ipcMain.on('window-maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMaximized()) win.unmaximize();
      else win.maximize();
    }
  });

  ipcMain.on('window-close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    win?.close();
  });

  ipcMain.on('app:setDirty', (_event, dirty: boolean) => {
    isDocumentDirty = Boolean(dirty);
  });

  ipcMain.on('window-force-close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    forceCloseApproved = true;
    isDocumentDirty = false;
    win?.close();
  });

  // Dialog handlers
  ipcMain.handle('dialog:openDirectory', async (event, options?: OpenDialogOptions) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const opts: OpenDialogOptions = {
      title: 'Select Folder',
      properties: ['openDirectory'],
      ...options,
    };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (!res.canceled && res.filePaths) {
      res.filePaths.forEach(authorizePath);
    }
    return res;
  });

  ipcMain.handle('dialog:openFile', async (event, options?: OpenDialogOptions) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const opts: OpenDialogOptions = {
      title: 'Open File',
      properties: ['openFile'],
      filters: [
        { name: 'WhizPoint ID Files (*.wid, *.whizbatch)', extensions: ['wid', 'whizbatch'] },
        { name: 'Template Layout (*.wid)', extensions: ['wid'] },
        { name: 'Batch Package (*.whizbatch)', extensions: ['whizbatch'] },
        { name: 'All Files (*.*)', extensions: ['*'] },
      ],
      ...options,
    };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (!res.canceled && res.filePaths) {
      res.filePaths.forEach(authorizePath);
    }
    return res;
  });

  ipcMain.handle('dialog:saveFile', async (event, options?: SaveDialogOptions) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const opts: SaveDialogOptions = {
      title: 'Save Document',
      filters: [{ name: 'PDF Document (*.pdf)', extensions: ['pdf'] }],
      ...options,
    };
    const res = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
    if (!res.canceled && res.filePath) {
      authorizePath(res.filePath);
    }
    return res;
  });

  // Shell open path & show in folder handlers
  ipcMain.handle('shell:openPath', async (_event, filePath: string) => {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      return 'Invalid file path';
    }
    const resolved = path.resolve(filePath);
    if (!isPathAuthorized(resolved)) {
      return 'Access denied: path not authorized';
    }
    return shell.openPath(resolved);
  });

  ipcMain.handle('shell:showItemInFolder', async (_event, filePath: string) => {
    if (typeof filePath !== 'string' || !filePath.trim()) return false;
    const resolved = path.resolve(filePath);
    if (fs.existsSync(resolved)) {
      shell.showItemInFolder(resolved);
      return true;
    }
    const dir = path.dirname(resolved);
    if (fs.existsSync(dir)) {
      await shell.openPath(dir);
      return true;
    }
    return false;
  });

  // File system handlers with path authorization validation
  const assertValidPath = (p: string): string => {
    if (typeof p !== 'string' || !p.trim()) {
      throw new Error('Invalid file system path');
    }
    const resolved = path.resolve(p);
    if (!isPathAuthorized(resolved)) {
      throw new Error('Access denied: path outside authorized directories');
    }
    return resolved;
  };

  ipcMain.handle('fs:readFile', async (_event, filePath: string) => {
    const resolved = assertValidPath(filePath);
    return fs.promises.readFile(resolved, 'utf-8');
  });

  ipcMain.handle('fs:readFileBase64', async (_event, filePath: string) => {
    const resolved = assertValidPath(filePath);
    return fs.promises.readFile(resolved, 'base64');
  });

  ipcMain.handle('fs:writeFile', async (_event, filePath: string, data: string | Uint8Array) => {
    const resolved = assertValidPath(filePath);
    return fs.promises.writeFile(resolved, data);
  });

  ipcMain.handle('fs:writeFileBase64', async (_event, filePath: string, base64Data: string) => {
    const resolved = assertValidPath(filePath);
    const buffer = Buffer.from(base64Data, 'base64');
    return fs.promises.writeFile(resolved, buffer);
  });

  ipcMain.handle('fs:readDir', async (_event, dirPath: string) => {
    const resolved = assertValidPath(dirPath);
    const stat = await fs.promises.stat(resolved);
    if (!stat.isDirectory()) {
      throw new Error('Selected path is not a directory');
    }
    return fs.promises.readdir(resolved);
  });

  // WhizPoint ID PDF printing & production handlers
  ipcMain.handle('pdf:saveTemp', async (_event, filename: string, base64Data: string) => {
    const tempDir = app.getPath('temp');
    const safeFilename = filename.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const filePath = path.join(tempDir, safeFilename);
    const buffer = Buffer.from(base64Data, 'base64');
    await fs.promises.writeFile(filePath, buffer);
    return filePath;
  });

  ipcMain.handle(
    'pdf:printDirect',
    async (
      _event,
      inputData: string,
      printOptions?: { printerName?: string; silent?: boolean; copies?: number }
    ) => {
      let filePath = inputData;
      let createdTempFile = false;
      const isHtml = inputData.trimStart().startsWith('<') || inputData.endsWith('.html');

      if (isHtml) {
        if (!fs.existsSync(inputData)) {
          const tempDir = app.getPath('temp');
          filePath = path.join(tempDir, `WhizPoint_Print_${Date.now()}.html`);
          await fs.promises.writeFile(filePath, inputData, 'utf-8');
          createdTempFile = true;
        }
      } else if (!fs.existsSync(inputData)) {
        const tempDir = app.getPath('temp');
        filePath = path.join(tempDir, `WhizPoint_Print_${Date.now()}.pdf`);
        const buffer = Buffer.from(inputData, 'base64');
        await fs.promises.writeFile(filePath, buffer);
        createdTempFile = true;
      }

      const cleanupTempFile = () => {
        if (createdTempFile) {
          fs.promises.unlink(filePath).catch(() => {});
        }
      };

      const brandIcon = getAppIcon();
      const printWin = new BrowserWindow({
        show: false,
        width: 1200,
        height: 1600,
        title: 'WhizPoint ID Production Print',
        icon: brandIcon,
        webPreferences: {
          nodeIntegration: false,
          plugins: true,
          backgroundThrottling: false,
        },
      });

      const isSilent = printOptions?.silent ?? false;
      const deviceName = printOptions?.printerName || '';
      const copies = printOptions?.copies || 1;

      try {
        if (isHtml) {
          await printWin.loadFile(filePath);
          // Wait for all card images and SVG elements to fully decode before printing
          await printWin.webContents.executeJavaScript(`
            Promise.all([
              ...Array.from(document.querySelectorAll('img')).map(img =>
                img.complete
                  ? (img.decode ? img.decode().catch(() => {}) : Promise.resolve())
                  : new Promise(res => { img.onload = img.onerror = res; })
              ),
              ...Array.from(document.querySelectorAll('image')).map(svgImg =>
                new Promise(res => {
                  const src = svgImg.getAttribute('href') || svgImg.getAttribute('xlink:href');
                  if (!src) return res();
                  const testImg = new Image();
                  testImg.onload = testImg.onerror = res;
                  testImg.src = src;
                })
              ),
              new Promise(res => setTimeout(res, 250))
            ])
          `).catch(() => {});
        } else {
          const fileUrl = pathToFileURL(filePath).toString();
          await printWin.loadURL(fileUrl);
        }

        return await new Promise<{ success: boolean; failureReason?: string }>((resolve) => {
          printWin.webContents.print(
            {
              silent: isSilent,
              printBackground: true,
              color: true,
              deviceName: deviceName,
              copies: copies,
              margins: {
                marginType: 'none',
              },
            },
            (success, failureReason) => {
              if (!printWin.isDestroyed()) printWin.close();
              cleanupTempFile();
              resolve({ success, failureReason });
            }
          );
        });
      } catch (err: any) {
        if (!printWin.isDestroyed()) printWin.close();
        cleanupTempFile();
        return { success: false, failureReason: String(err) };
      }
    }
  );

  ipcMain.handle('printers:list', async (event) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow();
      if (win) {
        return await win.webContents.getPrintersAsync();
      }
      return [];
    } catch (e) {
      console.warn('Failed to get printers:', e);
      return [];
    }
  });

  ipcMain.handle('app:getPaths', async () => {
    return {
      temp: app.getPath('temp'),
      downloads: app.getPath('downloads'),
      documents: app.getPath('documents'),
    };
  });

  ipcMain.handle('app:consumePendingOpens', async () => {
    const items = pendingExternalOpens.splice(0, pendingExternalOpens.length);
    return items;
  });

  // Live photo folder watcher for automatic photo re-matching
  ipcMain.handle('fs:watchDir', async (event, dirPath: string) => {
    const resolved = assertValidPath(dirPath);
    if (activeDirWatcher) {
      activeDirWatcher.close();
      activeDirWatcher = null;
    }
    if (watchDebounceTimer) {
      clearTimeout(watchDebounceTimer);
      watchDebounceTimer = null;
    }
    const sender = event.sender;
    activeDirWatcher = fs.watch(resolved, { persistent: false }, (_evType, filename) => {
      if (filename && !/\.(jpe?g|png|webp|bmp)$/i.test(filename)) return;
      if (watchDebounceTimer) clearTimeout(watchDebounceTimer);
      watchDebounceTimer = setTimeout(() => {
        if (!sender.isDestroyed()) {
          sender.send('fs:dir-changed', resolved);
        }
      }, 450);
    });
    return true;
  });

  ipcMain.handle('fs:unwatchDir', async () => {
    if (activeDirWatcher) {
      activeDirWatcher.close();
      activeDirWatcher = null;
    }
    if (watchDebounceTimer) {
      clearTimeout(watchDebounceTimer);
      watchDebounceTimer = null;
    }
    return true;
  });

  // Ephemeral LAN Wi-Fi share server for instant batch / .wid transfer across PCs
  ipcMain.handle(
    'share:startLanShare',
    async (_event, payloadBase64: string, filename: string) => {
      if (lanShareServer) {
        try {
          lanShareServer.close();
        } catch {}
        lanShareServer = null;
      }

      const safeName = filename.replace(/[^a-zA-Z0-9_.-]/g, '_') || 'batch.whizbatch';
      const payloadBuf = Buffer.from(payloadBase64, 'base64');
      const token = crypto.randomBytes(6).toString('hex');

      return await new Promise<{
        url: string;
        deepLink: string;
        landingUrl: string;
        ip: string;
        port: number;
      }>((resolve, reject) => {
        const srv = http.createServer((req, res) => {
          const reqUrl = (req.url || '').split('?')[0];
          if (reqUrl === `/download/${token}`) {
            res.writeHead(200, {
              'Content-Type': 'application/octet-stream',
              'Content-Length': payloadBuf.length,
              'Content-Disposition': `attachment; filename="${safeName}"`,
              'Access-Control-Allow-Origin': '*',
            });
            res.end(payloadBuf);
            return;
          }
          if (reqUrl === `/${token}` || reqUrl === '/') {
            const dl = `/download/${token}`;
            const escaped = safeName.replace(/</g, '&lt;').replace(/>/g, '&gt;');
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WhizPoint ID Share</title><style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px}.box{background:#1e293b;border:1px solid #334155;border-radius:16px;padding:28px;max-width:420px;width:100%;text-align:center}a.btn{display:block;margin-top:16px;padding:12px 18px;border-radius:10px;background:#2563eb;color:#fff;text-decoration:none;font-weight:700;font-size:14px}a.alt{background:#059669}</style></head><body><div class="box"><h2>WhizPoint ID Package</h2><p>${escaped} (${(payloadBuf.length / 1024).toFixed(1)} KB)</p><a class="btn" href="${dl}">Download File</a><a class="btn alt" href="whizid://import?url=${encodeURIComponent(`http://${getLocalLanIp()}:${(srv.address() as any).port}${dl}`)}">Open in WhizPoint ID</a></div></body></html>`);
            return;
          }
          res.writeHead(404);
          res.end('Not found');
        });

        srv.on('error', (err) => reject(err));
        srv.listen(0, '0.0.0.0', () => {
          lanShareServer = srv;
          const addr = srv.address();
          const port = typeof addr === 'object' && addr ? addr.port : 0;
          const ip = getLocalLanIp();
          const url = `http://${ip}:${port}/download/${token}`;
          const landingUrl = `http://${ip}:${port}/${token}`;
          const deepLink = `whizid://import?url=${encodeURIComponent(url)}`;
          resolve({ url, deepLink, landingUrl, ip, port });
        });
      });
    }
  );

  ipcMain.handle('share:stopLanShare', async () => {
    if (lanShareServer) {
      try {
        lanShareServer.close();
      } catch {}
      lanShareServer = null;
    }
    return true;
  });

  ipcMain.handle('share:fetchRemotePackage', async (_event, targetUrl: string) => {
    if (typeof targetUrl !== 'string' || !/^https?:\/\//i.test(targetUrl)) {
      throw new Error('Only HTTP/HTTPS share links are supported');
    }
    const resp = await fetch(targetUrl);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const arr = new Uint8Array(await resp.arrayBuffer());
    const disp = resp.headers.get('content-disposition') || '';
    const m = /filename="?([^";]+)"?/i.exec(disp);
    const filename = m?.[1] || targetUrl.split('/').pop()?.split('?')[0] || 'shared.whizbatch';
    return {
      base64: Buffer.from(arr).toString('base64'),
      filename,
    };
  });

  // Persistent C:\ProgramData\whizid Storage, Branding, Recent Files, Setup & Backup IPC
  const RESERVED_STORES = new Set(['license']);
  const assertStoreAllowed = (storeName: string) => {
    if (RESERVED_STORES.has(String(storeName || '').trim().toLowerCase())) {
      throw new Error('This store is managed by the license service.');
    }
  };

  ipcMain.handle('storage:readJson', async (_event, storeName: string) => {
    assertStoreAllowed(storeName);
    return readStoreJson(storeName);
  });

  ipcMain.handle('storage:writeJson', async (_event, storeName: string, value: string) => {
    assertStoreAllowed(storeName);
    await writeStoreJson(storeName, value);
    return true;
  });

  ipcMain.handle('storage:removeJson', async (_event, storeName: string) => {
    assertStoreAllowed(storeName);
    await removeStoreJson(storeName);
    return true;
  });

  ipcMain.handle('storage:savePhoto', async (_event, key: string, dataUrl: string) => {
    await savePhotoFile(key, dataUrl);
    return true;
  });

  ipcMain.handle('storage:loadPhotos', async (_event, keys: string[]) => {
    return loadPhotoFiles(keys);
  });

  ipcMain.handle('storage:deletePhoto', async (_event, key: string) => {
    await deletePhotoFile(key);
    return true;
  });

  ipcMain.handle('storage:getInfo', async () => {
    return getPersistentStorageInfo();
  });

  ipcMain.handle('storage:openFolder', async () => {
    const { rootPath } = resolveStorageRoot();
    authorizePath(rootPath);
    return shell.openPath(rootPath);
  });

  ipcMain.handle('storage:setCustomRoot', async (_event, newPath: string | null) => {
    const res = setCustomStorageRoot(newPath);
    authorizePath(res.rootPath);
    return res;
  });

  ipcMain.handle('storage:clearAll', async () => {
    await clearPersistentStorage();
    return true;
  });

  ipcMain.handle('branding:get', async () => {
    return readBrandingConfig();
  });
  // Licensing / seat activation
  ipcMain.handle('license:getStatus', async () => {
    return getLicenseStatus();
  });

  ipcMain.handle('license:refresh', async () => {
    return refreshLicense();
  });

  ipcMain.handle('license:activate', async (_event, key: string) => {
    return activateWithKey(String(key || ''));
  });

  ipcMain.handle('license:deactivate', async () => {
    return deactivateCurrentPc();
  });

  ipcMain.handle('license:getInfo', async () => {
    return getLicenseMachineInfo();
  });  ipcMain.handle('branding:save', async (_event, updates: Partial<BrandingConfig>) => {
    return saveBrandingConfig(updates);
  });

  ipcMain.handle('setup:getState', async () => {
    const state = await readSetupState();
    return {
      ...state,
      forceSetup: hasSetupArg,
    };
  });

  ipcMain.handle('setup:complete', async (_event, brandingUpdates?: Partial<BrandingConfig>) => {
    if (brandingUpdates) {
      await saveBrandingConfig({
        ...brandingUpdates,
        setupCompleted: true,
        installedAt: brandingUpdates.installedAt || new Date().toISOString(),
      });
    }
    return writeSetupState(true);
  });

  ipcMain.handle('setup:probeEnvironment', async () => {
    const info = await getPersistentStorageInfo();
    return {
      rootPath: info.rootPath,
      writable: info.writable,
      isFallback: info.isFallback,
      fallbackReason: info.fallbackReason,
      osPlatform: os.platform(),
      osRelease: os.release(),
      totalMemoryMb: Math.round(os.totalmem() / (1024 * 1024)),
      cpuCores: os.cpus().length,
    };
  });

  ipcMain.handle('recentFiles:get', async () => {
    const items = await readRecentFiles();
    items.forEach((item) => {
      if (item.filePath) authorizePath(item.filePath);
    });
    return items;
  });

  ipcMain.handle('recentFiles:add', async (_event, entry: Omit<RecentFileEntry, 'exists' | 'sizeBytes'>) => {
    if (entry.filePath) authorizePath(entry.filePath);
    return addRecentFile(entry);
  });

  ipcMain.handle('recentFiles:remove', async (_event, filePath: string) => {
    return removeRecentFile(filePath);
  });

  ipcMain.handle('recentFiles:clear', async () => {
    return clearRecentFiles();
  });

  ipcMain.handle('recovery:save', async (_event, widJson: string) => {
    await saveRecoverySnapshot(widJson);
    return true;
  });

  ipcMain.handle('recovery:load', async () => {
    return loadRecoverySnapshot();
  });

  ipcMain.handle('recovery:clear', async () => {
    await clearRecoverySnapshot();
    return true;
  });

  ipcMain.handle('audit:append', async (_event, entry: PrintAuditEntry) => {
    await appendPrintAuditLog(entry);
    return true;
  });

  ipcMain.handle('audit:read', async (_event, limit?: number) => {
    return readPrintAuditLogs(limit);
  });

  ipcMain.handle('backup:export', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const stamp = new Date().toISOString().slice(0, 10);
    const opts: SaveDialogOptions = {
      title: 'Export Full WhizPoint ID Backup (.whizbackup)',
      defaultPath: `WhizPointID_Backup_${stamp}.whizbackup`,
      filters: [{ name: 'WhizPoint ID Backup (*.whizbackup)', extensions: ['whizbackup'] }],
    };
    const res = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
    if (res.canceled || !res.filePath) return { canceled: true };
    authorizePath(res.filePath);
    const out = await exportFullBackupZip(res.filePath);
    return { canceled: false, filePath: res.filePath, ...out };
  });

  ipcMain.handle('backup:import', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const opts: OpenDialogOptions = {
      title: 'Restore WhizPoint ID Backup (.whizbackup)',
      properties: ['openFile'],
      filters: [{ name: 'WhizPoint ID Backup (*.whizbackup)', extensions: ['whizbackup'] }],
    };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (res.canceled || !res.filePaths?.[0]) return { canceled: true };
    authorizePath(res.filePaths[0]);
    const out = await importFullBackupZip(res.filePaths[0]);
    return { canceled: false, filePath: res.filePaths[0], ...out };
  });
}

registerIpcHandlers();

function createWindow() {
  const brandIcon = getAppIcon();

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    frame: false,
    title: 'WhizPoint ID',
    icon: brandIcon,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      plugins: true,
      preload: fs.existsSync(path.join(__dirname, 'preload.cjs'))
        ? path.join(__dirname, 'preload.cjs')
        : path.join(__dirname, 'preload.js'),
    },
  });

  if (brandIcon && !brandIcon.isEmpty()) {
    win.setIcon(brandIcon);
  }

  win.setTitle('WhizPoint ID');
  win.on('page-title-updated', (event) => {
    event.preventDefault();
    win.setTitle('WhizPoint ID');
  });

  win.on('close', (event) => {
    if (isDocumentDirty && !forceCloseApproved && !win.isDestroyed()) {
      event.preventDefault();
      win.webContents.send('app:confirm-close');
    }
  });

  // Open all external links in system default browser / external application (never pop up secondary Electron windows)
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('will-quit', () => {
  if (activeDirWatcher) {
    activeDirWatcher.close();
    activeDirWatcher = null;
  }
  if (lanShareServer) {
    try {
      lanShareServer.close();
    } catch {}
    lanShareServer = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
