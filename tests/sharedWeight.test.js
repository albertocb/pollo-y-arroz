const assert = require('node:assert/strict');
const { test } = require('node:test');
const { weighInsToSave } = require('../.tmp-test/domain/energy/sharedWeight.js');

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const reading = (when, kg, more = {}) => ({ id: `${when}-${kg}`, at: when, kg, own: false, ...more });
const run = ({ readings, weighIns = [], times = {}, deleted = {} }) =>
    weighInsToSave({ readings, weighIns, marks: { since: at(20, 12), times, deleted }, today: '2026-12-25' }).map(({ date, kg }) => [date, kg]);

test('empty days take the last reading of the day, oldest day first', () => {
    assert.deepEqual(run({ readings: [reading(at(24, 9), 80.2), reading(at(23, 8), 80.6), reading(at(23, 20), 81.4)] }), [['2026-12-23', 81.4], ['2026-12-24', 80.2]]);
});

test('weigh-ins from before turning it on are kept, unless one is taken later that day', () => {
    const weighIns = [{ date: '2026-12-10', kg: 82 }, { date: '2026-12-20', kg: 81 }];
    assert.deepEqual(run({ weighIns, readings: [reading(at(10, 23), 79), reading(at(20, 9), 79)] }), []);
    assert.deepEqual(run({ weighIns, readings: [reading(at(20, 18), 80.5)] }), [['2026-12-20', 80.5]]);
});

test('on a day typed here, only a later reading of another app wins', () => {
    const typed = { weighIns: [{ date: '2026-12-24', kg: 80 }], times: { '2026-12-24': { at: at(24, 8) } } };
    assert.deepEqual(run({ ...typed, readings: [reading(at(24, 7), 81)] }), []);
    assert.deepEqual(run({ ...typed, readings: [reading(at(24, 9), 81)] }), [['2026-12-24', 81]]);
    assert.deepEqual(run({ ...typed, readings: [reading(at(24, 9), 80.004)] }), []);
});

test('a reading corrected in the other app replaces the one that came before', () => {
    const came = { weighIns: [{ date: '2026-12-24', kg: 80 }], times: { '2026-12-24': { at: at(24, 8), modifiedAt: at(24, 8) } } };
    assert.deepEqual(run({ ...came, readings: [reading(at(24, 8), 78, { modifiedAt: at(24, 10) })] }), [['2026-12-24', 78]]);
    assert.deepEqual(run({ ...came, readings: [reading(at(24, 8), 78, { modifiedAt: at(24, 8) })] }), []);
});

test("this app's own records fill empty days but never change a weigh-in", () => {
    const own = reading(at(24, 9), 81, { own: true });
    assert.deepEqual(run({ readings: [own] }), [['2026-12-24', 81]]);
    assert.deepEqual(run({ weighIns: [{ date: '2026-12-24', kg: 80 }], times: { '2026-12-24': { at: at(24, 8) } }, readings: [own] }), []);
});

test('a deleted weigh-in does not come back, but a later one of that day does', () => {
    const deleted = { '2026-12-24': at(24, 10) };
    assert.deepEqual(run({ deleted, readings: [reading(at(24, 9), 81)] }), []);
    assert.deepEqual(run({ deleted, readings: [reading(at(24, 9), 81), reading(at(24, 11), 80)] }), [['2026-12-24', 80]]);
});

test('readings that make no sense, too old or in the future are left out', () => {
    assert.deepEqual(run({ readings: [reading(at(24, 9), 8), reading(at(24, 9), 800), reading('x', 80), reading(new Date(2026, 10, 24, 9).toISOString(), 80), reading(at(26, 9), 80)] }), []);
    assert.deepEqual(run({ readings: [reading(new Date(2026, 10, 25, 9).toISOString(), 80.013605)] }), [['2026-11-25', 80.01]]);
});
