/// <reference types="vite/client" />

export interface SystemPrinterInfo {
  name: string;
  displayName: string;
  description: string;
  status: number;
  isDefault: boolean;
}

interface Window {
  electronAPI?: {
    windowMinimize: () => void;
    windowMaximize: () => void;
    windowClose: () => void;
    showOpenDialog: (options?: any) => Promise<{ canceled: boolean; filePaths: string[] }>;
    showSaveDialog: (options?: any) => Promise<{ canceled: boolean; filePath?: string }>;
    readFile: (filePath: string) => Promise<string>;
    readFileBase64: (filePath: string) => Promise<string>;
    writeFile: (filePath: string, data: string | Uint8Array) => Promise<void>;
    readDir: (dirPath: string) => Promise<string[]>;
    openPath?: (filePath: string) => Promise<string>;
    saveTempPdf?: (filename: string, base64Data: string) => Promise<string>;
    getPrinters?: () => Promise<SystemPrinterInfo[]>;
    printPdf?: (
      target: string,
      options?: { printerName?: string; silent?: boolean; copies?: number }
    ) => Promise<{ success: boolean; failureReason?: string }>;
    getAppPaths?: () => Promise<{ temp: string; downloads: string; documents: string }>;
  };
}
