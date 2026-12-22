import { reloadAppAsync } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import journal from '../../drizzle/meta/_journal.json';
import { localDate, localTime } from '../domain/common/dates';
import { recipePhotoFolder } from '../media/recipePhotos';
import { remindersEnabled, setRemindersEnabled } from '../notifications/reminders';
import { type Backup, BackupError, dumpTables, makeBackup, parseBackup, restoreTables } from '../repositories/backup';
import type { Db } from '../repositories/types';
import { THEME_MODES, useAppearance } from '../store/appearance';
import { useBatchDraft, useRecipeDraft } from '../store/batchDraft';
import { SCAN_DESTINATIONS, useScanPrefs } from '../store/scanPrefs';
import { INSTALLED_VERSION, useUpdates } from '../store/updates';

const MIME = 'application/json';
const LAST_KEY = 'backup.lastAt';
const SCHEMA = journal.entries.length - 1;

/** When the last copy was made (ISO), to remind the user in Profile. */
export const useLastBackup = create<{ at: string | null }>()(() => ({ at: Storage.getItemSync(LAST_KEY) }));
export function setLastBackup(at: string): void {
    Storage.setItemSync(LAST_KEY, at);
    useLastBackup.setState({ at });
}

/** Everything the user has put in the app: tables, settings and recipe photos. */
async function collect(db: Db): Promise<Backup> {
    const tables = dumpTables(db);
    const photos: Backup['photos'] = {};
    for (const recipe of tables.recipes) {
        if (typeof recipe.photo_uri !== 'string') continue;
        const file = new File(recipe.photo_uri);
        // The folder's address is another one on another phone: keep only the name.
        recipe.photo_uri = file.exists ? file.name : null;
        if (file.exists) photos[file.name] = await file.base64();
    }
    return makeBackup({
        schema: SCHEMA,
        createdAt: new Date().toISOString(),
        appVersion: INSTALLED_VERSION,
        settings: {
            theme: useAppearance.getState().mode,
            scanDestination: useScanPrefs.getState().destination,
            reminders: remindersEnabled(),
            autoCheckUpdates: useUpdates.getState().autoCheck,
        },
        tables,
        photos,
    });
}

const fileName = () => `pollo-y-arroz-${localDate()}-${localTime().replace(':', '')}.json`;

/**
 * Hands a copy to the app the user picks (Drive, mail…) and returns when it
 * was made. Android does not say whether it was sent or the menu just closed,
 * so the screen asks before counting it as the last copy.
 */
export async function shareBackup(db: Db): Promise<string> {
    const backup = await collect(db);
    const folder = new Directory(Paths.cache, 'backup');
    // Earlier copies are not left lying around in the cache.
    if (folder.exists) folder.delete();
    folder.create({ intermediates: true });
    const file = new File(folder, fileName());
    await file.write(JSON.stringify(backup));
    await shareAsync(file.uri, { mimeType: MIME });
    return backup.createdAt;
}

/** Saves a copy in a folder of the phone the user picks. Returns false if they cancel. */
export async function saveBackup(db: Db): Promise<boolean> {
    let folder: Directory;
    try {
        folder = await Directory.pickDirectoryAsync();
    } catch (e) {
        if (isCancel(e)) return false;
        throw e;
    }
    const backup = await collect(db);
    await folder.createFile(fileName(), MIME).write(JSON.stringify(backup));
    setLastBackup(backup.createdAt);
    return true;
}

const isCancel = (e: unknown) => /cancel/i.test(`${(e as { code?: string })?.code} ${(e as Error)?.message}`);

/** Lets the user pick a copy and checks it. Null if they cancel; throws BackupError if it is no good. */
export async function pickBackup(): Promise<Backup | null> {
    // Any type: Drive and mail apps do not always know a .json for what it is.
    const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
    return picked.canceled ? null : parseBackup(await picked.result.text(), SCHEMA);
}

const undoFile = () => new File(Paths.document, 'before-restore.json');

/** The data there was before the last restore, if it is still kept. */
export async function undoBackup(): Promise<Backup | null> {
    try {
        const file = undoFile();
        return file.exists ? parseBackup(await file.text(), SCHEMA) : null;
    } catch {
        return null;
    }
}

/**
 * Replaces all the app's data with a copy, then opens the app again so no
 * screen keeps what it showed before. What there was is kept first, to be
 * able to go back. If anything fails, the data stays as it was.
 */
export async function restoreBackup(db: Db, backup: Backup): Promise<void> {
    const before = JSON.stringify(await collect(db));
    const added = new Map<string, File>();
    try {
        const stamp = Date.now();
        for (const [name, base64] of Object.entries(backup.photos)) {
            const file = new File(recipePhotoFolder(), `recipe-${stamp}-${added.size}.jpg`);
            added.set(name, file);
            await file.write(base64, { encoding: 'base64' });
        }
        const recipes = (backup.tables.recipes ?? []).map((r) => ({ ...r, photo_uri: added.get(String(r.photo_uri))?.uri ?? null }));
        await undoFile().write(before);
        restoreTables(db, { ...backup.tables, recipes });
    } catch (e) {
        for (const file of added.values()) if (file.exists) file.delete();
        throw e;
    }
    // From here on the data is already the copy's: nothing below may report a failure.
    try {
        const kept = new Set([...added.values()].map((f) => f.name));
        for (const file of recipePhotoFolder().list()) if (!kept.has(file.name)) file.delete();
        // Half-written recipes and batches point at foods that may no longer be there.
        useBatchDraft.getState().reset();
        useRecipeDraft.getState().reset();
        await applySettings(db, backup.settings);
    } catch {
        console.warn('Could not restore every setting');
    }
    await reloadAppAsync();
}

async function applySettings(db: Db, { theme, scanDestination, reminders, autoCheckUpdates }: Backup['settings']): Promise<void> {
    const mode = THEME_MODES.find((m) => m === theme);
    if (mode) useAppearance.getState().setMode(mode);
    const destination = SCAN_DESTINATIONS.find((d) => d === scanDestination);
    if (destination) useScanPrefs.getState().setDestination(destination);
    if (typeof autoCheckUpdates === 'boolean') useUpdates.getState().setAutoCheck(autoCheckUpdates);
    // On a new phone this asks for permission; without it, reminders stay off.
    if (typeof reminders === 'boolean') await setRemindersEnabled(db, reminders);
}

export { BackupError };
