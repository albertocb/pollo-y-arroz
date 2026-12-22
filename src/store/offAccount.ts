import * as SecureStore from 'expo-secure-store';
import type { OffAccount } from '../sources/offContribute';

/**
 * The user's Open Food Facts account, encrypted by the phone (Android
 * Keystore). It is not in the app's settings, so no copy of the data has it.
 */
const KEY = 'off.account';

/** Only tells users of the app apart for OFF's moderators; it protects nothing, so Math.random is enough. */
function randomId(): string {
    return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

export function loadOffAccount(): OffAccount | null {
    try {
        const saved = SecureStore.getItem(KEY);
        return saved ? (JSON.parse(saved) as OffAccount) : null;
    } catch {
        // Unreadable (for example, after moving to another phone): the user types it again.
        return null;
    }
}

export function newOffAccount(user: string, password: string): OffAccount {
    return { user: user.trim(), password, appUuid: randomId() };
}

export function saveOffAccount(account: OffAccount): void {
    SecureStore.setItem(KEY, JSON.stringify(account));
}

export async function forgetOffAccount(): Promise<void> {
    await SecureStore.deleteItemAsync(KEY);
}
