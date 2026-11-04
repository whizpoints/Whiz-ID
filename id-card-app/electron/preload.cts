import { contextBridge, ipcRenderer, OpenDialogOptions, SaveDialogOptions } from 'electron';

const api = {
  windowMinimize: () => ipcRenderer.send('window-minimize'),
  windowMaximize: () => ipcRenderer.send('window-maximize'),
  windowClose: () => ipcRenderer.send('window-close'),
  showOpenDialog: (options?: OpenDialogOptions) =>
    ipcRenderer.invoke('dialog:openDirectory', options),
  showSaveDialog: (options?: SaveDialogOptions) =>
    ipcRenderer.invoke('dialog:saveFile', options),
  readFile: (filePath: string) => ipcRenderer.invoke('fs:readFile', filePath),
  readFileBase64: (filePath: string) => ipcRenderer.invoke('fs:readFileBase64', filePath),
  writeFile: (filePath: string, data: string | Uint8Array) =>
    ipcRenderer.invoke('fs:writeFile', filePath, data),
  readDir: (dirPath: string) => ipcRenderer.invoke('fs:readDir', dirPath),
  openPath: (filePath: string) => ipcRenderer.invoke('shell:openPath', filePath),
  saveTempPdf: (filename: string, base64Data: string) =>
    ipcRenderer.invoke('pdf:saveTemp', filename, base64Data),
  getPrinters: () => ipcRenderer.invoke('printers:list'),
  printPdf: (target: string, options?: { printerName?: string; silent?: boolean; copies?: number }) =>
    ipcRenderer.invoke('pdf:printDirect', target, options),
  getAppPaths: () => ipcRenderer.invoke('app:getPaths'),
};

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electronAPI', api);
  } catch {
    (window as any).electronAPI = api;
  }
} else {
  (window as any).electronAPI = api;
}
