import { addDays, localDate } from '../src/domain/common/dates';
import type { WeightReading } from '../src/domain/energy/sharedWeight';
import type { Db } from '../src/repositories/types';
import { logWeighIn, removeWeighIn, syncWeight, turnOffWeightSharing, turnOnWeightSharing, useWeightSharing } from '../src/sharing/weight';

/** Stand-ins for the table of weigh-ins and for Health Connect. */
const mockTable = new Map<string, number>();
let mockStore: WeightReading[] = [];
let mockAccess = { read: true, write: true };
const mockWrite = jest.fn(async ({ at, kg }: { at: string; kg: number }) => {
    const id = `own-${new Date(at).toDateString()}`;
    mockStore = [...mockStore.filter((r) => r.id !== id), { id, at, kg, own: true }];
});
const mockRead = jest.fn(async (since: Date) => mockStore.filter((r) => Date.parse(r.at) >= since.getTime()));

jest.mock('../src/repositories/weighIns', () => ({
    listWeighIns: () => [...mockTable].map(([date, kg]) => ({ date, kg })).sort((a, b) => a.date.localeCompare(b.date)),
    saveWeighIn: (_: unknown, date: string, kg: number) => void mockTable.set(date, kg),
    deleteWeighIn: (_: unknown, date: string) => void mockTable.delete(date),
}));
jest.mock('../src/sharing/healthConnect', () => ({
    openHealthConnect: async () => 'ready',
    requestWeightAccess: async () => mockAccess,
    getWeightAccess: async () => mockAccess,
    readWeights: (since: Date) => mockRead(since),
    writeWeight: (reading: { at: string; kg: number }) => mockWrite(reading),
    deleteWeights: async (ids: string[]) => {
        mockStore = mockStore.filter((r) => !ids.includes(r.id));
    },
}));

const db = {} as Db;
const NOW = new Date(2026, 11, 25, 12);
const today = localDate(NOW);
const yesterday = addDays(today, -1);
const at = (daysAgo: number, hour: number) => new Date(2026, 11, 25 - daysAgo, hour).toISOString();
const other = (when: string, kg: number): WeightReading => ({ id: `other-${when}`, at: when, kg, own: false });
const later = (minutes: number) => jest.setSystemTime(Date.now() + minutes * 60_000);

beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    turnOffWeightSharing();
    useWeightSharing.setState({ deleted: {} });
    mockTable.clear();
    mockStore = [];
    mockAccess = { read: true, write: true };
    jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

test('while it is off nothing is read or written', async () => {
    logWeighIn(db, today, 80);
    await syncWeight(db);
    expect(mockTable.get(today)).toBe(80);
    expect(mockWrite).not.toHaveBeenCalled();
    expect(mockRead).not.toHaveBeenCalled();
});

test('turning it on fills empty days, keeps the weigh-ins there were and shares the last one', async () => {
    mockTable.set(addDays(today, -3), 82).set(yesterday, 81);
    mockStore = [other(at(3, 9), 70), other(at(2, 9), 81.5)];
    expect(await turnOnWeightSharing(db)).toBe('on');
    expect([...mockTable].sort()).toEqual([[addDays(today, -3), 82], [addDays(today, -2), 81.5], [yesterday, 81]]);
    expect(mockWrite.mock.calls).toEqual([[{ at: at(1, 0), kg: 81 }]]);
});

test('what comes from another app is never written back, even after turning it off and on', async () => {
    mockStore = [other(at(0, 9), 80)];
    await turnOnWeightSharing(db);
    await syncWeight(db);
    turnOffWeightSharing();
    await turnOnWeightSharing(db);
    expect(mockTable.get(today)).toBe(80);
    expect(mockWrite).not.toHaveBeenCalled();
});

test('a weigh-in typed here goes out once, and a later one of another app replaces it here', async () => {
    await turnOnWeightSharing(db);
    logWeighIn(db, today, 80);
    await syncWeight(db);
    expect(mockWrite.mock.calls).toEqual([[{ at: NOW.toISOString(), kg: 80 }]]);
    mockStore.push(other(at(0, 11), 90));
    await syncWeight(db);
    expect(mockTable.get(today)).toBe(80);
    later(60);
    mockStore.push(other(at(0, 13), 79));
    await syncWeight(db);
    expect(mockTable.get(today)).toBe(79);
    expect(mockWrite).toHaveBeenCalledTimes(1);
});

test('deleting removes the record written here, and one of another app does not come back', async () => {
    mockStore = [other(at(1, 9), 81)];
    await turnOnWeightSharing(db);
    logWeighIn(db, today, 80);
    await syncWeight(db);
    later(1);
    removeWeighIn(db, today);
    removeWeighIn(db, yesterday);
    await syncWeight(db);
    await syncWeight(db);
    expect(mockTable.size).toBe(0);
    expect(mockStore.map((r) => r.own)).toEqual([false]);
});

test('one deleted while it was off does not come back on turning it on', async () => {
    mockTable.set(yesterday, 81);
    await turnOnWeightSharing(db);
    turnOffWeightSharing();
    removeWeighIn(db, yesterday);
    await turnOnWeightSharing(db);
    expect(mockTable.size).toBe(0);
    expect(mockStore).toEqual([]);
});

test('without permission to write, or if writing fails, the weigh-in waits', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await turnOnWeightSharing(db);
    mockAccess = { read: true, write: false };
    logWeighIn(db, today, 80);
    await syncWeight(db);
    expect(mockWrite).not.toHaveBeenCalled();
    expect(useWeightSharing.getState().missingAccess).toBe(true);
    mockAccess = { read: true, write: true };
    mockWrite.mockRejectedValueOnce(new Error('x'));
    await syncWeight(db);
    expect(mockStore).toEqual([]);
    await syncWeight(db);
    expect(mockStore.map((r) => r.kg)).toEqual([80]);
});

test('without any permission it stays off', async () => {
    mockAccess = { read: false, write: false };
    expect(await turnOnWeightSharing(db)).toBe('denied');
    expect(useWeightSharing.getState().since).toBeNull();
});

test('turning it off while reading brings nothing in', async () => {
    await turnOnWeightSharing(db);
    mockStore = [other(at(0, 9), 80)];
    mockRead.mockImplementationOnce(async () => {
        turnOffWeightSharing();
        return mockStore;
    });
    await syncWeight(db);
    expect(mockTable.size).toBe(0);
});
