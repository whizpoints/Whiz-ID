const { contextBridge, ipcRenderer } = require('electron');

const api = {
  windowMinimize: () => ipcRenderer.send('window-minimize'),
  windowMaximize: () => ipcRenderer.send('window-maximize'),
  windowClose: () => ipcRenderer.send('window-close'),
  windowForceClose: () => ipcRenderer.send('window-force-close'),
  setDocumentDirty: (dirty) => ipcRenderer.send('app:setDirty', Boolean(dirty)),
  onConfirmClose: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('app:confirm-close', handler);
    return () => ipcRenderer.removeListener('app:confirm-close', handler);
  },
  showOpenDialog: (options) => ipcRenderer.invoke('dialog:openDirectory', options),
  showOpenFileDialog: (options) => ipcRenderer.invoke('dialog:openFile', options),
  showSaveDialog: (options) => ipcRenderer.invoke('dialog:saveFile', options),
  readFile: (filePath) => ipcRenderer.invoke('fs:readFile', filePath),
  readFileBase64: (filePath) => ipcRenderer.invoke('fs:readFileBase64', filePath),
  writeFile: (filePath, data) => ipcRenderer.invoke('fs:writeFile', filePath, data),
  writeFileBase64: (filePath, base64Data) => ipcRenderer.invoke('fs:writeFileBase64', filePath, base64Data),
  readDir: (dirPath) => ipcRenderer.invoke('fs:readDir', dirPath),
  watchDir: (dirPath) => ipcRenderer.invoke('fs:watchDir', dirPath),
  unwatchDir: () => ipcRenderer.invoke('fs:unwatchDir'),
  onDirChanged: (callback) => {
    const handler = (_e, dirPath) => callback(dirPath);
    ipcRenderer.on('fs:dir-changed', handler);
    return () => ipcRenderer.removeListener('fs:dir-changed', handler);
  },
  openPath: (filePath) => ipcRenderer.invoke('shell:openPath', filePath),
  showItemInFolder: (filePath) => ipcRenderer.invoke('shell:showItemInFolder', filePath),
  saveTempPdf: (filename, base64Data) => ipcRenderer.invoke('pdf:saveTemp', filename, base64Data),
  getPrinters: () => ipcRenderer.invoke('printers:list'),
  printPdf: (target, options) => ipcRenderer.invoke('pdf:printDirect', target, options),
  getAppPaths: () => ipcRenderer.invoke('app:getPaths'),
  consumePendingOpens: () => ipcRenderer.invoke('app:consumePendingOpens'),
  onExternalOpen: (callback) => {
    const handler = (_e, item) => callback(item);
    ipcRenderer.on('app:external-open', handler);
    return () => ipcRenderer.removeListener('app:external-open', handler);
  },
  startLanShare: (base64Data, filename) => ipcRenderer.invoke('share:startLanShare', base64Data, filename),
  stopLanShare: () => ipcRenderer.invoke('share:stopLanShare'),
  fetchRemotePackage: (url) => ipcRenderer.invoke('share:fetchRemotePackage', url),

  // Dedicated C:\ProgramData\whizid Storage, Branding, Setup, Recent Files & Backup
  storageReadJson: (storeName) => ipcRenderer.invoke('storage:readJson', storeName),
  storageWriteJson: (storeName, value) => ipcRenderer.invoke('storage:writeJson', storeName, value),
  storageRemoveJson: (storeName) => ipcRenderer.invoke('storage:removeJson', storeName),
  storageSavePhoto: (key, dataUrl) => ipcRenderer.invoke('storage:savePhoto', key, dataUrl),
  storageLoadPhotos: (keys) => ipcRenderer.invoke('storage:loadPhotos', keys),
  storageDeletePhoto: (key) => ipcRenderer.invoke('storage:deletePhoto', key),
  storageGetInfo: () => ipcRenderer.invoke('storage:getInfo'),
  storageOpenFolder: () => ipcRenderer.invoke('storage:openFolder'),
  storageSetCustomRoot: (newPath) => ipcRenderer.invoke('storage:setCustomRoot', newPath),
  storageClearAll: () => ipcRenderer.invoke('storage:clearAll'),

  brandingGet: () => ipcRenderer.invoke('branding:get'),
  brandingSave: (updates) => ipcRenderer.invoke('branding:save', updates),

  // License activation, seat management and offline lease
  licenseGetStatus: () => ipcRenderer.invoke('license:getStatus'),
  licenseRefresh: () => ipcRenderer.invoke('license:refresh'),
  licenseActivate: (key) => ipcRenderer.invoke('license:activate', key),
  licenseDeactivate: () => ipcRenderer.invoke('license:deactivate'),
  licenseGetInfo: () => ipcRenderer.invoke('license:getInfo'),

  setupGetState: () => ipcRenderer.invoke('setup:getState'),
  setupComplete: (brandingUpdates) => ipcRenderer.invoke('setup:complete', brandingUpdates),
  setupProbeEnvironment: () => ipcRenderer.invoke('setup:probeEnvironment'),

  recentFilesGet: () => ipcRenderer.invoke('recentFiles:get'),
  recentFilesAdd: (entry) => ipcRenderer.invoke('recentFiles:add', entry),
  recentFilesRemove: (filePath) => ipcRenderer.invoke('recentFiles:remove', filePath),
  recentFilesClear: () => ipcRenderer.invoke('recentFiles:clear'),

  recoverySave: (widJson) => ipcRenderer.invoke('recovery:save', widJson),
  recoveryLoad: () => ipcRenderer.invoke('recovery:load'),
  recoveryClear: () => ipcRenderer.invoke('recovery:clear'),

  auditAppend: (entry) => ipcRenderer.invoke('audit:append', entry),
  auditRead: (limit) => ipcRenderer.invoke('audit:read', limit),

  backupExport: () => ipcRenderer.invoke('backup:export'),
  backupImport: () => ipcRenderer.invoke('backup:import'),
};

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electronAPI', api);
  } catch {
    window.electronAPI = api;
  }
} else {
  window.electronAPI = api;
}
