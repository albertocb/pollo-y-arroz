import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * What a scanned product is for, chosen on the screen after the scan. Most
 * of a weekly shop goes into batches (Alberto, 2026-12-21), so "to cook" is
 * marked unless the user picks another default in Profile; eating it right
 * away has to be chosen on purpose.
 */
export type ScanDestination = 'cook' | 'eat' | 'save';
export const SCAN_DESTINATIONS: ScanDestination[] = ['cook', 'eat', 'save'];

type ScanPrefs = {
    destination: ScanDestination;
    setDestination: (destination: ScanDestination) => void;
};

const storage = createJSONStorage(() => ({
    getItem: (key: string) => Storage.getItemSync(key),
    setItem: (key: string, value: string) => Storage.setItemSync(key, value),
    removeItem: (key: string) => {
        Storage.removeItemSync(key);
    },
}));

export const useScanPrefs = create<ScanPrefs>()(
    persist(
        (set) => ({
            destination: 'cook',
            setDestination: (destination) => set({ destination }),
        }),
        { name: 'settings.scan', storage, partialize: ({ destination }) => ({ destination }) },
    ),
);
