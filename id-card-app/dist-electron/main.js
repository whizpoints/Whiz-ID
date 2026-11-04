import { app, BrowserWindow, ipcMain, dialog, shell, nativeImage } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDev = process.env.NODE_ENV === 'development';
// Set application identity
app.setName('WhizPoint ID');
if (process.platform === 'win32') {
    app.setAppUserModelId('com.whizpoint.idmaker');
}
// Enable Chromium native hardware-accelerated Shape Detection API (FaceDetector)
app.commandLine.appendSwitch('enable-blink-features', 'ShapeDetection');
// Function to resolve brand icon (prefer high-resolution logo.png, then favicon.ico)
function getAppIcon() {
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
            }
            catch (err) {
                console.warn('Failed to load icon from', p, err);
            }
        }
    }
    return undefined;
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
            if (win.isMaximized())
                win.unmaximize();
            else
                win.maximize();
        }
    });
    ipcMain.on('window-close', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
        win?.close();
    });
    // Dialog handlers with official WhizPoint ID window branding
    ipcMain.handle('dialog:openDirectory', async (event, options) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        const opts = {
            title: 'WhizPoint ID — Select Folder',
            properties: ['openDirectory'],
            ...options,
        };
        if (win) {
            return dialog.showOpenDialog(win, opts);
        }
        return dialog.showOpenDialog(opts);
    });
    ipcMain.handle('dialog:saveFile', async (event, options) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        const opts = {
            title: 'WhizPoint ID — Save Document',
            filters: [{ name: 'PDF Document (*.pdf)', extensions: ['pdf'] }],
            ...options,
        };
        if (win) {
            return dialog.showSaveDialog(win, opts);
        }
        return dialog.showSaveDialog(opts);
    });
    // Shell open path handler
    ipcMain.handle('shell:openPath', async (_event, filePath) => {
        return shell.openPath(filePath);
    });
    // File system handlers
    ipcMain.handle('fs:readFile', async (_event, filePath) => {
        return fs.promises.readFile(filePath, 'utf-8');
    });
    ipcMain.handle('fs:readFileBase64', async (_event, filePath) => {
        return fs.promises.readFile(filePath, 'base64');
    });
    ipcMain.handle('fs:writeFile', async (_event, filePath, data) => {
        return fs.promises.writeFile(filePath, data);
    });
    ipcMain.handle('fs:readDir', async (_event, dirPath) => {
        return fs.promises.readdir(dirPath);
    });
    // WhizPoint ID PDF printing & production handlers
    ipcMain.handle('pdf:saveTemp', async (_event, filename, base64Data) => {
        const tempDir = app.getPath('temp');
        const safeFilename = filename.replace(/[^a-zA-Z0-9_.-]/g, '_');
        const filePath = path.join(tempDir, safeFilename);
        const buffer = Buffer.from(base64Data, 'base64');
        await fs.promises.writeFile(filePath, buffer);
        return filePath;
    });
    ipcMain.handle('pdf:printDirect', async (_event, inputData, printOptions) => {
        let filePath = inputData;
        const isHtml = inputData.trimStart().startsWith('<') || inputData.endsWith('.html');
        if (isHtml) {
            if (!fs.existsSync(inputData)) {
                const tempDir = app.getPath('temp');
                filePath = path.join(tempDir, `WhizPoint_Print_${Date.now()}.html`);
                await fs.promises.writeFile(filePath, inputData, 'utf-8');
            }
        }
        else if (!fs.existsSync(inputData)) {
            const tempDir = app.getPath('temp');
            filePath = path.join(tempDir, `WhizPoint_Print_${Date.now()}.pdf`);
            const buffer = Buffer.from(inputData, 'base64');
            await fs.promises.writeFile(filePath, buffer);
        }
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
          `).catch(() => { });
            }
            else {
                const fileUrl = pathToFileURL(filePath).toString();
                await printWin.loadURL(fileUrl);
            }
            return await new Promise((resolve) => {
                printWin.webContents.print({
                    silent: isSilent,
                    printBackground: true,
                    color: true,
                    deviceName: deviceName,
                    copies: copies,
                    margins: {
                        marginType: 'none',
                    },
                }, (success, failureReason) => {
                    if (!printWin.isDestroyed())
                        printWin.close();
                    resolve({ success, failureReason });
                });
            });
        }
        catch (err) {
            if (!printWin.isDestroyed())
                printWin.close();
            return { success: false, failureReason: String(err) };
        }
    });
    ipcMain.handle('printers:list', async (event) => {
        try {
            const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow();
            if (win) {
                return await win.webContents.getPrintersAsync();
            }
            return [];
        }
        catch (e) {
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
            sandbox: false,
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
    // Open all external links in system default browser / external application (never pop up secondary Electron windows)
    win.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });
    if (isDev) {
        win.loadURL('http://localhost:5173');
    }
    else {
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
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
