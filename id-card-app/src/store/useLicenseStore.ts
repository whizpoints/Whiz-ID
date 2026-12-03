import { create } from 'zustand';
import type { LicenseStatus } from '@/types/electron';

interface LicenseStore {
  status: LicenseStatus | null;
  checking: boolean;
  lastCheckedAt: number | null;
  setStatus: (status: LicenseStatus) => void;
  setChecking: (checking: boolean) => void;
  markChecked: () => void;
}

export const useLicenseStore = create<LicenseStore>((set) => ({
  status: null,
  checking: true,
  lastCheckedAt: null,
  setStatus: (status) => set({ status, checking: false }),
  setChecking: (checking) => set({ checking }),
  markChecked: () => set({ lastCheckedAt: Date.now() }),
}));
