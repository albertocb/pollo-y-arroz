import Constants from 'expo-constants';
import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { autoCheckDue, checkForUpdate, isNewer, versionStatus, type Release, type VersionStatus } from '../sources/updates';

/** The version this build was made with (app.json `version`). */
export const INSTALLED_VERSION: string | null = Constants.expoConfig?.version ?? null;

type Status = 'idle' | 'checking' | 'up_to_date' | 'busy' | 'offline';

type Updates = {
    /** Check once a day when the app opens. On by default; off in Profile. */
    autoCheck: boolean;
    lastCheckedAt: number | null;
    /** Last attempt that failed, so the automatic check waits before trying again. */
    lastFailedAt: number | null;
    /** The newer release last found, kept so the notice survives a restart without internet. */
    available: Release | null;
    /** A version the user closed the notice for in Today: not shown there again. */
    dismissed: string | null;
    /** Result of the last check in this session; not saved. */
    status: Status;
    setAutoCheck: (on: boolean) => void;
    dismiss: (version: string) => void;
    check: () => Promise<void>;
    checkIfDue: () => void;
};

const storage = createJSONStorage(() => ({
    getItem: (key: string) => Storage.getItemSync(key),
    setItem: (key: string, value: string) => Storage.setItemSync(key, value),
    removeItem: (key: string) => {
        Storage.removeItemSync(key);
    },
}));

export const useUpdates = create<Updates>()(
    persist(
        (set, get) => ({
            autoCheck: true,
            lastCheckedAt: null,
            lastFailedAt: null,
            available: null,
            dismissed: null,
            status: 'idle',
            setAutoCheck: (autoCheck) => set({ autoCheck }),
            dismiss: (version) => set({ dismissed: version }),
            check: async () => {
                if (get().status === 'checking') return;
                set({ status: 'checking' });
                const result = await checkForUpdate(INSTALLED_VERSION);
                if (result.kind === 'offline' || result.kind === 'busy') {
                    set({ status: result.kind, lastFailedAt: Date.now() });
                    return;
                }
                set({
                    status: result.kind === 'available' ? 'idle' : 'up_to_date',
                    available: result.kind === 'available' ? result.release : null,
                    lastCheckedAt: Date.now(),
                    lastFailedAt: null,
                });
            },
            checkIfDue: () => {
                const { autoCheck, lastCheckedAt, lastFailedAt, check } = get();
                if (autoCheck && autoCheckDue(lastCheckedAt, Date.now(), lastFailedAt)) void check();
            },
        }),
        {
            name: 'settings.updates',
            storage,
            partialize: ({ autoCheck, lastCheckedAt, lastFailedAt, available, dismissed }) => ({ autoCheck, lastCheckedAt, lastFailedAt, available, dismissed }),
        },
    ),
);

/** The newer release found, if it is still newer than what is installed. */
export function useAvailableUpdate(): Release | null {
    const available = useUpdates((s) => s.available);
    return available && isNewer(available.version, INSTALLED_VERSION) ? available : null;
}

/** Whether the installed version is the latest, from the last check that worked (saved, so it shows after a restart). */
export function useVersionStatus(): VersionStatus {
    const available = useUpdates((s) => s.available);
    const lastCheckedAt = useUpdates((s) => s.lastCheckedAt);
    return versionStatus(INSTALLED_VERSION, available, lastCheckedAt);
}
