export interface OpenDialogOptions {
  title?: string;
  defaultPath?: string;
  buttonLabel?: string;
  filters?: { name: string; extensions: string[] }[];
  properties?: Array<
    | 'openFile'
    | 'openDirectory'
    | 'multiSelections'
    | 'showHiddenFiles'
    | 'createDirectory'
    | 'promptToCreate'
    | 'noResolveAliases'
    | 'treatPackageAsDirectory'
    | 'dontAddToRecent'
  >;
  message?: string;
}

export interface OpenDialogReturnValue {
  canceled: boolean;
  filePaths: string[];
}

export interface SaveDialogOptions {
  title?: string;
  defaultPath?: string;
  buttonLabel?: string;
  filters?: { name: string; extensions: string[] }[];
  message?: string;
  nameFieldLabel?: string;
  showsTagField?: boolean;
}

export interface SaveDialogReturnValue {
  canceled: boolean;
  filePath?: string;
}

export interface ElectronAPI {
  windowMinimize: () => void;
  windowMaximize: () => void;
  windowClose: () => void;
  showOpenDialog: (options?: OpenDialogOptions) => Promise<OpenDialogReturnValue>;
  showSaveDialog: (options?: SaveDialogOptions) => Promise<SaveDialogReturnValue>;
  readFile: (filePath: string) => Promise<string>;
  readFileBase64: (filePath: string) => Promise<string>;
  writeFile: (filePath: string, data: string | Uint8Array) => Promise<void>;
  readDir: (dirPath: string) => Promise<string[]>;
  openPath?: (filePath: string) => Promise<string>;
  saveTempPdf?: (filename: string, base64Data: string) => Promise<string>;
  getPrinters?: () => Promise<Array<{ name: string; displayName?: string; description?: string; status?: number; isDefault?: boolean }>>;
  printPdf?: (
    target: string,
    options?: { printerName?: string; silent?: boolean; copies?: number }
  ) => Promise<{ success: boolean; failureReason?: string }>;
  getAppPaths?: () => Promise<{ temp: string; downloads: string; documents: string }>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
