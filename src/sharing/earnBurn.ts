import Storage from 'expo-sqlite/kv-store';
import { clearPublished, publish, selfAppId } from 'shared-health-contract';
import { create } from 'zustand';
import { localDate } from '../domain/common/dates';
import { dailyIntakeRows } from '../repositories/sharing';
import type { Db } from '../repositories/types';

const ENABLED_KEY = 'sharing.earnBurn';

/** Off until the user turns it on in Profile: health data only leaves the app when they say so. */
export const useSharing = create<{ enabled: boolean }>()(() => ({ enabled: Storage.getItemSync(ENABLED_KEY) === '1' }));

/** False off Android and in test builds with another package, which the contract does not know. */
export function canShare(): boolean {
    return selfAppId() === 'polloyarroz';
}

// One write at a time, so that turning it off is never undone by a write that started before.
let last: Promise<void> = Promise.resolve();
function inOrder(job: () => Promise<unknown>): Promise<void> {
    last = last.then(job).then(
        () => undefined,
        // EarnBurn keeps the last totals it could read; the next change tries again.
        () => console.warn('Could not update what EarnBurn sees'),
    );
    return last;
}

/** Hands EarnBurn, on this phone, the totals of each day. Does nothing while it is off. */
export function syncSharing(db: Db): Promise<void> {
    return inOrder(async () => {
        if (useSharing.getState().enabled && canShare()) await publish('daily_intake', dailyIntakeRows(db, localDate()));
    });
}

/** Turning it off also deletes what was shared. */
export function setSharing(db: Db, enabled: boolean): Promise<void> {
    Storage.setItemSync(ENABLED_KEY, enabled ? '1' : '0');
    useSharing.setState({ enabled });
    return enabled ? syncSharing(db) : inOrder(clearPublished);
}
