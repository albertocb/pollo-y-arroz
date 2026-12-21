import { clearPublished, publish } from 'shared-health-contract';
import { dailyIntakeRows } from '../src/repositories/sharing';
import type { Db } from '../src/repositories/types';
import { setSharing, syncSharing } from '../src/sharing/earnBurn';

jest.mock('shared-health-contract', () => ({ selfAppId: () => 'polloyarroz', publish: jest.fn(async () => 1), clearPublished: jest.fn(async () => {}) }));
jest.mock('../src/repositories/sharing', () => ({ dailyIntakeRows: jest.fn(() => [{ date: '2026-12-21' }]) }));

const db = {} as Db;
beforeEach(() => jest.clearAllMocks());

test('nothing is shared until the user turns it on', async () => {
    await syncSharing(db);
    expect(dailyIntakeRows).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
    await setSharing(db, true);
    expect(publish).toHaveBeenCalledWith('daily_intake', [{ date: '2026-12-21' }]);
});

test('turning it off deletes what was shared, after any write in progress', async () => {
    const order: string[] = [];
    (publish as jest.Mock).mockImplementationOnce(async () => {
        await new Promise((done) => setTimeout(done, 20));
        order.push('publish');
    });
    (clearPublished as jest.Mock).mockImplementationOnce(async () => void order.push('clear'));
    void setSharing(db, true);
    await new Promise((started) => setTimeout(started, 5));
    await setSharing(db, false);
    expect(order).toEqual(['publish', 'clear']);
    await syncSharing(db);
    expect(publish).toHaveBeenCalledTimes(1);
});

test('a failed write does not stop the next one', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    (publish as jest.Mock).mockRejectedValueOnce(new Error('x'));
    await setSharing(db, true);
    await syncSharing(db);
    expect(publish).toHaveBeenCalledTimes(2);
});
