import { create } from 'zustand';
import type { BrandingConfig, RecentFileEntry } from '@/types/electron';

const WEB_BRANDING_KEY = 'whizid_branding_config';
const WEB_RECENT_FILES_KEY = 'whizid_recent_files';

export const DEFAULT_BRANDING_STATE: BrandingConfig = {
  businessName: 'WhizPoint Studio',
  taglineOrContact: '',
  logoDataUrl: null,
  showFooterOnProof: true,
  defaultWatermarkEnabled: false,
  defaultWatermarkText: 'PROOF COPY — NOT FOR PRODUCTION',
  defaultWatermarkOpacity: 0.14,
  setupCompleted: false,
  installedAt: null,
  updatedAt: new Date().toISOString(),
};

interface BrandingStoreState extends BrandingConfig {
  isLoaded: boolean;
  showSetupWizard: boolean;
  recentFiles: RecentFileEntry[];

  loadFromDisk: () => Promise<void>;
  saveBranding: (updates: Partial<BrandingConfig>) => Promise<BrandingConfig>;
  completeSetup: (updates?: Partial<BrandingConfig>) => Promise<void>;
  setShowSetupWizard: (show: boolean) => void;

  loadRecentFiles: () => Promise<void>;
  addRecentFile: (entry: Omit<RecentFileEntry, 'exists' | 'sizeBytes'>) => Promise<void>;
  removeRecentFile: (filePath: string) => Promise<void>;
  clearRecentFiles: () => Promise<void>;
}

export const useBrandingStore = create<BrandingStoreState>((set, get) => ({
  ...DEFAULT_BRANDING_STATE,
  isLoaded: false,
  showSetupWizard: false,
  recentFiles: [],

  loadFromDisk: async () => {
    try {
      if (typeof window !== 'undefined' && window.electronAPI?.brandingGet) {
        const [cfg, setupState, recents] = await Promise.all([
          window.electronAPI.brandingGet(),
          window.electronAPI.setupGetState?.(),
          window.electronAPI.recentFilesGet?.(),
        ]);
        const needsWizard = Boolean(setupState?.forceSetup || !setupState?.completed || !cfg.setupCompleted);
        set({
          ...DEFAULT_BRANDING_STATE,
          ...cfg,
          isLoaded: true,
          showSetupWizard: needsWizard,
          recentFiles: recents || [],
        });
        return;
      }

      // Web fallback
      let parsed: Partial<BrandingConfig> = {};
      try {
        const raw = localStorage.getItem(WEB_BRANDING_KEY);
        if (raw) parsed = JSON.parse(raw);
      } catch {
        // ignore
      }
      let recents: RecentFileEntry[] = [];
      try {
        const rawRec = localStorage.getItem(WEB_RECENT_FILES_KEY);
        if (rawRec) recents = JSON.parse(rawRec);
      } catch {
        // ignore
      }

      set({
        ...DEFAULT_BRANDING_STATE,
        ...parsed,
        isLoaded: true,
        showSetupWizard: false,
        recentFiles: recents,
      });
    } catch {
      set({ isLoaded: true });
    }
  },

  saveBranding: async (updates) => {
    const curr = get();
    const next: BrandingConfig = {
      businessName: updates.businessName ?? curr.businessName,
      taglineOrContact: updates.taglineOrContact ?? curr.taglineOrContact,
      logoDataUrl: updates.logoDataUrl !== undefined ? updates.logoDataUrl : curr.logoDataUrl,
      showFooterOnProof: updates.showFooterOnProof ?? curr.showFooterOnProof,
      defaultWatermarkEnabled: updates.defaultWatermarkEnabled ?? curr.defaultWatermarkEnabled,
      defaultWatermarkText: updates.defaultWatermarkText ?? curr.defaultWatermarkText,
      defaultWatermarkOpacity: updates.defaultWatermarkOpacity ?? curr.defaultWatermarkOpacity,
      setupCompleted: updates.setupCompleted ?? curr.setupCompleted,
      installedAt: updates.installedAt !== undefined ? updates.installedAt : curr.installedAt,
      updatedAt: new Date().toISOString(),
    };

    if (typeof window !== 'undefined' && window.electronAPI?.brandingSave) {
      const saved = await window.electronAPI.brandingSave(next);
      set({ ...saved });
      return saved;
    }

    try {
      localStorage.setItem(WEB_BRANDING_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    set({ ...next });
    return next;
  },

  completeSetup: async (updates) => {
    const saved = await get().saveBranding({
      ...updates,
      setupCompleted: true,
      installedAt: get().installedAt || new Date().toISOString(),
    });
    if (typeof window !== 'undefined' && window.electronAPI?.setupComplete) {
      await window.electronAPI.setupComplete(saved);
    }
    set({
      ...saved,
      setupCompleted: true,
      showSetupWizard: false,
    });
  },

  setShowSetupWizard: (show) => set({ showSetupWizard: show }),

  loadRecentFiles: async () => {
    if (typeof window !== 'undefined' && window.electronAPI?.recentFilesGet) {
      const items = await window.electronAPI.recentFilesGet();
      set({ recentFiles: items });
    }
  },

  addRecentFile: async (entry) => {
    if (typeof window !== 'undefined' && window.electronAPI?.recentFilesAdd) {
      const items = await window.electronAPI.recentFilesAdd(entry);
      set({ recentFiles: items });
      return;
    }
    const curr = get().recentFiles.filter((r) => r.filePath !== entry.filePath);
    const updated = [{ ...entry, exists: true }, ...curr].slice(0, 20);
    set({ recentFiles: updated });
    try {
      localStorage.setItem(WEB_RECENT_FILES_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  },

  removeRecentFile: async (filePath) => {
    if (typeof window !== 'undefined' && window.electronAPI?.recentFilesRemove) {
      const items = await window.electronAPI.recentFilesRemove(filePath);
      set({ recentFiles: items });
      return;
    }
    const updated = get().recentFiles.filter((r) => r.filePath !== filePath);
    set({ recentFiles: updated });
  },

  clearRecentFiles: async () => {
    if (typeof window !== 'undefined' && window.electronAPI?.recentFilesClear) {
      const items = await window.electronAPI.recentFilesClear();
      set({ recentFiles: items });
      return;
    }
    set({ recentFiles: [] });
  },
}));
