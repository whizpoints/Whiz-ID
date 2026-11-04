import { contextBridge, ipcRenderer } from 'electron';
const api = {
    windowMinimize: () => ipcRenderer.send('window-minimize'),
    windowMaximize: () => ipcRenderer.send('window-maximize'),
    windowClose: () => ipcRenderer.send('window-close'),
    showOpenDialog: (options) => ipcRenderer.invoke('dialog:openDirectory', options),
    showSaveDialog: (options) => ipcRenderer.invoke('dialog:saveFile', options),
    readFile: (filePath) => ipcRenderer.invoke('fs:readFile', filePath),
    readFileBase64: (filePath) => ipcRenderer.invoke('fs:readFileBase64', filePath),
    writeFile: (filePath, data) => ipcRenderer.invoke('fs:writeFile', filePath, data),
    readDir: (dirPath) => ipcRenderer.invoke('fs:readDir', dirPath),
    openPath: (filePath) => ipcRenderer.invoke('shell:openPath', filePath),
    saveTempPdf: (filename, base64Data) => ipcRenderer.invoke('pdf:saveTemp', filename, base64Data),
    getPrinters: () => ipcRenderer.invoke('printers:list'),
    printPdf: (target, options) => ipcRenderer.invoke('pdf:printDirect', target, options),
    getAppPaths: () => ipcRenderer.invoke('app:getPaths'),
};
if (process.contextIsolated) {
    try {
        contextBridge.exposeInMainWorld('electronAPI', api);
    }
    catch {
        window.electronAPI = api;
    }
}
else {
    window.electronAPI = api;
}
