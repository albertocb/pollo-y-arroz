import { Platform, TurboModuleRegistry } from 'react-native';
import type { Permission, RecordingMethod } from 'react-native-health-connect';
import { localDate } from '../domain/common/dates';
import type { WeightReading } from '../domain/energy/sharedWeight';

/** The only file that talks to Health Connect, Android's store of health data on the phone. */

type Library = typeof import('react-native-health-connect');

const PERMISSIONS: Permission[] = [
    { accessType: 'read', recordType: 'Weight' },
    { accessType: 'write', recordType: 'Weight' },
];
/** `RecordingMethod.RECORDING_METHOD_MANUAL_ENTRY`, without loading the library for it. */
const MANUAL_ENTRY: RecordingMethod = 3;
/** One record per day: a correction replaces it instead of adding another. */
const OWN_ID = 'polloyarroz-weight-';

export type WeightAccess = { read: boolean; write: boolean };

/** Whether this build carries the library: importing it where it is missing (iOS, tests) throws. */
export function hasHealthConnect(): boolean {
    return Platform.OS === 'android' && TurboModuleRegistry.get('HealthConnect') !== null;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const library = (): Library => require('react-native-health-connect');

/** Gets it ready to use. `update`: on Android 13 and older it is an app, missing or out of date. */
export async function openHealthConnect(): Promise<'ready' | 'update' | 'unavailable'> {
    if (!hasHealthConnect()) return 'unavailable';
    const { getSdkStatus, initialize, SdkAvailabilityStatus } = library();
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'update';
    if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) return 'unavailable';
    return (await initialize()) ? 'ready' : 'unavailable';
}

export async function getWeightAccess(): Promise<WeightAccess> {
    const granted = await library().getGrantedPermissions();
    const can = (accessType: string) => granted.some((p) => p.accessType === accessType && p.recordType === 'Weight');
    return { read: can('read'), write: can('write') };
}

/** Android's own dialog. After two refusals it no longer shows: it must be allowed in the settings. */
export async function requestWeightAccess(): Promise<WeightAccess> {
    await library().requestPermission(PERMISSIONS);
    return getWeightAccess();
}

export function openHealthConnectSettings(): void {
    library().openHealthConnectSettings();
}

export async function readWeights(since: Date): Promise<WeightReading[]> {
    const readings: WeightReading[] = [];
    let pageToken: string | undefined;
    do {
        const page = await library().readRecords('Weight', { timeRangeFilter: { operator: 'after', startTime: since.toISOString() }, ascendingOrder: false, pageToken });
        for (const { time, weight, metadata } of page.records) {
            readings.push({ id: metadata?.id ?? '', at: time, kg: weight.inKilograms, modifiedAt: metadata?.lastModifiedTime, own: !!metadata?.clientRecordId?.startsWith(OWN_ID) });
        }
        pageToken = page.pageToken || undefined;
    } while (pageToken);
    return readings;
}

export async function writeWeight({ at, kg }: { at: string; kg: number }): Promise<void> {
    const metadata = { clientRecordId: `${OWN_ID}${localDate(new Date(at))}`, clientRecordVersion: Date.now(), recordingMethod: MANUAL_ENTRY };
    await library().insertRecords([{ recordType: 'Weight', time: at, weight: { value: kg, unit: 'kilograms' }, metadata }]);
}

/** Only works on records this app wrote. */
export async function deleteWeights(ids: string[]): Promise<void> {
    await library().deleteRecordsByUuids('Weight', ids, []);
}
