import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { localDate } from '../domain/common/dates';
import { firstSharedDay, wasDeleted, weighInsToSave, type WeightMarks } from '../domain/energy/sharedWeight';
import type { Db } from '../repositories/types';
import { deleteWeighIn, listWeighIns, saveWeighIn } from '../repositories/weighIns';
import { deleteWeights, getWeightAccess, openHealthConnect, readWeights, requestWeightAccess, writeWeight } from './healthConnect';

const KEY = 'sharing.weight';

type State = Omit<WeightMarks, 'since'> & {
    /** ISO time it was turned on; null while it is off, as it is until the user asks for it in Profile. */
    since: string | null;
    /** Typed here and not written to Health Connect yet, by day. Kept, so nothing is lost if the app closes first. */
    pending: Record<string, { at: string; kg: number }>;
};

const EMPTY: State = { since: null, times: {}, deleted: {}, pending: {} };

function load(): State {
    try {
        return { ...EMPTY, ...JSON.parse(Storage.getItemSync(KEY) ?? '{}') };
    } catch {
        return EMPTY;
    }
}

/** `missingAccess`: it is on but Health Connect no longer lets the app read or write. Checked on every sync, not kept. */
export const useWeightSharing = create<State & { missingAccess: boolean }>()(() => ({ ...load(), missingAccess: false }));

function update(changes: Partial<State>): void {
    useWeightSharing.setState(changes);
    const { since, times, deleted, pending } = useWeightSharing.getState();
    Storage.setItemSync(KEY, JSON.stringify({ since, times, deleted, pending }));
}

function without<T>(days: Record<string, T>, date: string): Record<string, T> {
    const { [date]: _, ...rest } = days;
    return rest;
}
const fromDay = <T>(days: Record<string, T>, first: string) => Object.fromEntries(Object.entries(days).filter(([date]) => date >= first));

/** Local time of a day, as ISO. */
function timeOf(date: string, hour: number): string {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d, hour).toISOString();
}

/** Saves a weigh-in typed by the user and, if it is on, shares it. */
export function logWeighIn(db: Db, date: string, kg: number): void {
    saveWeighIn(db, date, kg);
    const { since, times, deleted, pending } = useWeightSharing.getState();
    const now = new Date();
    // Saved just after midnight, or for an earlier day: the time must still fall on its day.
    const at = localDate(now) === date ? now.toISOString() : timeOf(date, 12);
    update({ deleted: without(deleted, date), ...(since && { times: { ...times, [date]: { at } }, pending: { ...pending, [date]: { at, kg } } }) });
    void syncWeight(db);
}

/** Deletes a weigh-in. The deletion is kept even while sharing is off, or turning it on would bring it back. */
export function removeWeighIn(db: Db, date: string): void {
    deleteWeighIn(db, date);
    const { times, deleted, pending } = useWeightSharing.getState();
    update({ times: without(times, date), pending: without(pending, date), deleted: { ...deleted, [date]: new Date().toISOString() } });
    void syncWeight(db);
}

async function sync(db: Db): Promise<void> {
    const isOn = () => useWeightSharing.getState().since != null;
    if (!isOn() || (await openHealthConnect()) !== 'ready') return;
    const access = await getWeightAccess();
    useWeightSharing.setState({ missingAccess: !access.read || !access.write });

    // First what was typed here, so other apps have it whatever happens next.
    if (access.write) {
        for (const [date, reading] of Object.entries(useWeightSharing.getState().pending)) {
            if (!isOn()) return;
            // Deleted or typed again while the one before was being written.
            if (useWeightSharing.getState().pending[date]?.at !== reading.at) continue;
            await writeWeight(reading);
            const { pending } = useWeightSharing.getState();
            if (pending[date]?.at === reading.at) update({ pending: without(pending, date) });
        }
    }
    if (!access.read) return;

    const first = firstSharedDay(localDate());
    const oldest = Object.keys(useWeightSharing.getState().deleted).reduce((a, b) => (b < a ? b : a), first);
    const readings = await readWeights(new Date(timeOf(oldest, 0)));

    // Everything is read again here: the user may have typed, deleted or turned it off meanwhile.
    const { since, times, deleted } = useWeightSharing.getState();
    if (!since) return;
    const today = localDate();
    const news = weighInsToSave({ readings, weighIns: listWeighIns(db), marks: { since, times, deleted }, today });
    const newTimes = { ...times };
    for (const { date, kg, at, modifiedAt } of news) {
        // Saved without going through `logWeighIn`: what another app wrote is never written back.
        saveWeighIn(db, date, kg);
        newTimes[date] = { at, modifiedAt };
    }
    update({ times: fromDay(newTimes, firstSharedDay(today)) });

    if (!access.write) return;
    const gone = readings.filter((r) => r.own && r.id && wasDeleted(r, deleted)).map((r) => r.id);
    if (gone.length) await deleteWeights(gone);
    // Older days are never brought in, so their deletion need not be remembered any longer.
    update({ deleted: fromDay(useWeightSharing.getState().deleted, first) });
}

// One at a time, so two syncs never mix their reads and writes.
let last: Promise<void> = Promise.resolve();

/** Shares the weigh-ins typed here and brings in those of other apps. Does nothing while it is off. */
export function syncWeight(db: Db): Promise<void> {
    last = last.then(() => sync(db)).catch(() => console.warn('Could not share the weight with Health Connect'));
    return last;
}

/** Asks for the permissions and turns it on. The last weigh-in goes out unless another app already has that day. */
export async function turnOnWeightSharing(db: Db): Promise<'on' | 'denied' | 'update' | 'unavailable'> {
    const status = await openHealthConnect();
    if (status !== 'ready') return status;
    const access = await requestWeightAccess();
    if (!access.read && !access.write) return 'denied';
    if (useWeightSharing.getState().since == null) {
        const latest = listWeighIns(db).at(-1);
        const share = latest && latest.date >= firstSharedDay(localDate()) ? latest : null;
        const taken = share && access.read ? (await readWeights(new Date(timeOf(share.date, 0)))).some((r) => !r.own && localDate(new Date(r.at)) === share.date) : false;
        // Its hour is not known: dated at the start of the day, so any other reading of that day wins.
        update({ since: new Date().toISOString(), times: {}, pending: share && !taken ? { [share.date]: { at: timeOf(share.date, 0), kg: share.kg } } : {} });
    }
    await syncWeight(db);
    return 'on';
}

/** Stops reading and writing. What was already shared stays in Health Connect, where the user can delete it. */
export function turnOffWeightSharing(): void {
    update({ since: null, times: {}, pending: {} });
    useWeightSharing.setState({ missingAccess: false });
}
