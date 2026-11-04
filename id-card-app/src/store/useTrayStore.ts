import { create } from 'zustand';
import { persist } from 'zustand/middleware';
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
}

export const useTrayStore = create<TrayState>()(
  persist(
    (set) => ({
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
    }),
    {
      name: 'tray-storage',
    }
  )
);
