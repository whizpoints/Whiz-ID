import { app, BrowserWindow } from 'electron';

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  const html = `<!DOCTYPE html><html><head><style>@page{size:A4;margin:0;}body{margin:0;}</style></head><body><h1 style="color:red;">TEST PRINT</h1></body></html>`;
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  
  win.webContents.print({ silent: true }, (success, reason) => {
    console.log('HTML print result:', success, reason);
    app.quit();
  });
});
