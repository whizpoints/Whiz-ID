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
  forceSetup?: boolean;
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

export interface PrintAuditEntry {
  timestamp: string;
  action: 'pdf_proof' | 'pdf_tray' | 'pdf_calibration' | 'direct_print';
  batchName: string;
  cardCount: number;
  filename?: string;
  printerName?: string;
  watermarked?: boolean;
}

export type LicenseStatusKind = 'active' | 'unactivated' | 'expired' | 'blocked';

export interface LicenseStatus {
  status: LicenseStatusKind;
  reason?: string;
  message?: string;
  licenseKeyMasked?: string;
  plan?: string;
  planName?: string;
  seats?: number;
  seatsUsed?: number;
  accountEmailMasked?: string;
  machineId: string;
  machineName: string;
  activatedAt?: string;
  expiresAt?: string;
  offlineDaysRemaining?: number;
  online: boolean;
  canRetry: boolean;
}

export interface LicenseMachineInfo {
  machineId: string;
  machineName: string;
  apiBase: string;
  appVersion: string;
}

export interface ElectronAPI {
  windowMinimize: () => void;
  windowMaximize: () => void;
  windowClose: () => void;
  windowForceClose?: () => void;
  setDocumentDirty?: (dirty: boolean) => void;
  onConfirmClose?: (callback: () => void) => () => void;
  showOpenDialog: (options?: OpenDialogOptions) => Promise<OpenDialogReturnValue>;
  showOpenFileDialog?: (options?: OpenDialogOptions) => Promise<OpenDialogReturnValue>;
  showSaveDialog: (options?: SaveDialogOptions) => Promise<SaveDialogReturnValue>;
  readFile: (filePath: string) => Promise<string>;
  readFileBase64: (filePath: string) => Promise<string>;
  writeFile: (filePath: string, data: string | Uint8Array) => Promise<void>;
  writeFileBase64?: (filePath: string, base64Data: string) => Promise<void>;
  readDir: (dirPath: string) => Promise<string[]>;
  watchDir?: (dirPath: string) => Promise<boolean>;
  unwatchDir?: () => Promise<boolean>;
  onDirChanged?: (callback: (dirPath: string) => void) => () => void;
  openPath?: (filePath: string) => Promise<string>;
  showItemInFolder?: (filePath: string) => Promise<boolean>;
  saveTempPdf?: (filename: string, base64Data: string) => Promise<string>;
  getPrinters?: () => Promise<Array<{ name: string; displayName?: string; description?: string; status?: number; isDefault?: boolean }>>;
  printPdf?: (
    target: string,
    options?: { printerName?: string; silent?: boolean; copies?: number }
  ) => Promise<{ success: boolean; failureReason?: string }>;
  getAppPaths?: () => Promise<{ temp: string; downloads: string; documents: string }>;
  consumePendingOpens?: () => Promise<Array<{ kind: 'file' | 'url'; target: string }>>;
  onExternalOpen?: (callback: (item: { kind: 'file' | 'url'; target: string }) => void) => () => void;
  startLanShare?: (
    base64Data: string,
    filename: string
  ) => Promise<{ url: string; deepLink: string; landingUrl: string; ip: string; port: number }>;
  stopLanShare?: () => Promise<boolean>;
  fetchRemotePackage?: (url: string) => Promise<{ base64: string; filename: string }>;

  // Persistent C:\ProgramData\whizid Storage, Branding, Setup, Recent Files & Backup
  storageReadJson?: (storeName: string) => Promise<string | null>;
  storageWriteJson?: (storeName: string, value: string) => Promise<boolean>;
  storageRemoveJson?: (storeName: string) => Promise<boolean>;
  storageSavePhoto?: (key: string, dataUrl: string) => Promise<boolean>;
  storageLoadPhotos?: (keys: string[]) => Promise<Record<string, string>>;
  storageDeletePhoto?: (key: string) => Promise<boolean>;
  storageGetInfo?: () => Promise<PersistentStorageInfo>;
  storageOpenFolder?: () => Promise<string>;
  storageSetCustomRoot?: (newPath: string | null) => Promise<{
    rootPath: string;
    defaultPath: string;
    isFallback: boolean;
    fallbackReason?: string;
  }>;
  storageClearAll?: () => Promise<boolean>;

  brandingGet?: () => Promise<BrandingConfig>;
  brandingSave?: (updates: Partial<BrandingConfig>) => Promise<BrandingConfig>;

  // License activation, seat management and offline lease
  licenseGetStatus?: () => Promise<LicenseStatus>;
  licenseRefresh?: () => Promise<LicenseStatus>;
  licenseActivate?: (key: string) => Promise<LicenseStatus>;
  licenseDeactivate?: () => Promise<LicenseStatus>;
  licenseGetInfo?: () => Promise<LicenseMachineInfo>;

  setupGetState?: () => Promise<SetupState>;
  setupComplete?: (brandingUpdates?: Partial<BrandingConfig>) => Promise<SetupState>;
  setupProbeEnvironment?: () => Promise<{
    rootPath: string;
    writable: boolean;
    isFallback: boolean;
    fallbackReason?: string;
    osPlatform: string;
    osRelease: string;
    totalMemoryMb: number;
    cpuCores: number;
  }>;

  recentFilesGet?: () => Promise<RecentFileEntry[]>;
  recentFilesAdd?: (entry: Omit<RecentFileEntry, 'exists' | 'sizeBytes'>) => Promise<RecentFileEntry[]>;
  recentFilesRemove?: (filePath: string) => Promise<RecentFileEntry[]>;
  recentFilesClear?: () => Promise<RecentFileEntry[]>;

  recoverySave?: (widJson: string) => Promise<boolean>;
  recoveryLoad?: () => Promise<string | null>;
  recoveryClear?: () => Promise<boolean>;

  auditAppend?: (entry: PrintAuditEntry) => Promise<boolean>;
  auditRead?: (limit?: number) => Promise<PrintAuditEntry[]>;

  backupExport?: () => Promise<{ canceled: boolean; filePath?: string; filesCount?: number; bytes?: number }>;
  backupImport?: () => Promise<{ canceled: boolean; filePath?: string; filesRestored?: number }>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
