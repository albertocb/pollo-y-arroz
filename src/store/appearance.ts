import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Which colours the app uses. The app's own light theme is the default, so
 * a phone in dark mode still opens Pollo y Arroz as it was designed; the
 * user can choose dark, or to follow the phone, in Profile.
 */
export type ThemeMode = 'light' | 'dark' | 'system';
export const THEME_MODES: ThemeMode[] = ['light', 'dark', 'system'];

type Appearance = {
    mode: ThemeMode;
    setMode: (mode: ThemeMode) => void;
};

const storage = createJSONStorage(() => ({
    getItem: (key: string) => Storage.getItemSync(key),
    setItem: (key: string, value: string) => Storage.setItemSync(key, value),
    removeItem: (key: string) => {
        Storage.removeItemSync(key);
    },
}));

export const useAppearance = create<Appearance>()(
    persist(
        (set) => ({
            mode: 'light',
            setMode: (mode) => set({ mode }),
        }),
        { name: 'settings.appearance', storage, partialize: ({ mode }) => ({ mode }) },
    ),
);
