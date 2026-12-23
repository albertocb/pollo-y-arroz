import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { localDate } from '../domain/common/dates';

/** Calls `changed` at each midnight and when the app comes back to the front: timers stop in the background. */
function subscribe(changed: () => void): () => void {
    let timer: ReturnType<typeof setTimeout>;
    const waitForMidnight = () => {
        const now = new Date();
        const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        timer = setTimeout(() => {
            changed();
            waitForMidnight();
        }, midnight.getTime() - now.getTime() + 50);
    };
    waitForMidnight();
    const state = AppState.addEventListener('change', (s) => {
        if (s !== 'active') return;
        clearTimeout(timer);
        changed();
        waitForMidnight();
    });
    return () => {
        clearTimeout(timer);
        state.remove();
    };
}

const getToday = () => localDate();

/**
 * Today as YYYY-MM-DD, kept up to date while a screen stays open. Screens
 * must use this and not `localDate()` while rendering: the React Compiler
 * keeps the first value, and what is logged would go to the day before.
 */
export function useToday(): string {
    return useSyncExternalStore(subscribe, getToday);
}
