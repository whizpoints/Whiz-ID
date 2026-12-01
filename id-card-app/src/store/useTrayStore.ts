import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { createIndexedDBStorage } from '@/services/idbStorage';
import {
  type CalibrationProfile,
  DEFAULT_CALIBRATION_PROFILE,
} from '@/services/calibrationMath';

export type HardwareProfile = CalibrationProfile;

interface TrayState {
  activeProfileId: string;
  profiles: CalibrationProfile[];
  addProfile: (profile: CalibrationProfile) => void;
  updateProfile: (id: string, updates: Partial<CalibrationProfile>) => void;
  deleteProfile: (id: string) => void;
  setActiveProfile: (id: string) => void;
  resetProfile: (id: string) => void;
  importProfile: (profile: CalibrationProfile) => CalibrationProfile;
}

export const useTrayStore = create<TrayState>()(
  persist(
    (set, get) => ({
      activeProfileId: 'default',
      profiles: [DEFAULT_CALIBRATION_PROFILE],

      addProfile: (profile) =>
        set((state) => ({
          profiles: [...state.profiles, profile],
          activeProfileId: profile.id,
        })),

      updateProfile: (id, updates) =>
        set((state) => ({
          profiles: state.profiles.map((p) => (p.id === id ? { ...p, ...updates } : p)),
        })),

      deleteProfile: (id) =>
        set((state) => {
          if (state.profiles.length <= 1) return state; // Keep at least one profile
          const remaining = state.profiles.filter((p) => p.id !== id);
          return {
            profiles: remaining,
            activeProfileId: state.activeProfileId === id ? remaining[0].id : state.activeProfileId,
          };
        }),

      setActiveProfile: (id) => set({ activeProfileId: id }),

      resetProfile: (id) =>
        set((state) => ({
          profiles: state.profiles.map((p) =>
            p.id === id
              ? {
                  ...DEFAULT_CALIBRATION_PROFILE,
                  id,
                  name: p.name,
                }
              : p
          ),
        })),

      importProfile: (incoming) => {
        const existing = get().profiles;
        const uniqueId = existing.some((p) => p.id === incoming.id)
          ? `calib_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
          : incoming.id || `calib_${Date.now()}`;
        const normalized: CalibrationProfile = {
          id: uniqueId,
          name: String(incoming.name || 'Imported Calibration').trim(),
          offsetX: Number(incoming.offsetX) || 0,
          offsetY: Number(incoming.offsetY) || 0,
          slot2YCorrection: Number(incoming.slot2YCorrection) || 0,
          scaleX: Number(incoming.scaleX) || 0,
          scaleY: Number(incoming.scaleY) || 0,
          preferredPrinter: incoming.preferredPrinter || undefined,
        };
        set((state) => ({
          profiles: [...state.profiles, normalized],
          activeProfileId: normalized.id,
        }));
        return normalized;
      },
    }),
    {
      name: 'tray-storage',
      storage: createJSONStorage(() => createIndexedDBStorage('tray-storage')),
    }
  )
);
