const test = require('node:test');
const assert = require('node:assert/strict');
const { adaptiveMaintenance, MAX_WEEKLY_STEP, MIN_LOGGED_DAYS } = require('../.tmp-test/domain/energy/adaptive');
const { addDays } = require('../.tmp-test/domain/common/dates');

// 2026-11-02 is a Monday.
const START = '2026-11-02';
const days = (n, fn) => Array.from({ length: n }, (_, i) => fn(addDays(START, i), i)).filter(Boolean);
const base = { formula: 2300, resting: 1750 };

/** `weeks` of history: intake per day (null = not logged) and a weight per day. */
function history(weeks, intakeOf, kgOf) {
  const n = weeks * 7;
  return {
    intake: days(n, (date, i) => (intakeOf(i) == null ? null : { date, kcal: intakeOf(i) })),
    weighIns: days(n, (date, i) => ({ date, kg: kgOf(i) })),
    today: addDays(START, n), // a Monday
  };
}

test('with no data the formula is the estimate', () => {
  const r = adaptiveMaintenance({ ...base, intake: [], weighIns: [], today: START });
  assert.equal(r.source, 'formula');
  assert.equal(r.kcal, 2300);
  assert.equal(r.recent.missingDays, 0);
  assert.equal(r.nextUpdate, '2026-11-09');
});

test('before 3 weeks of data it stays on the formula', () => {
  const h = history(2, () => 2600, () => 80);
  const r = adaptiveMaintenance({ ...base, ...h });
  assert.equal(r.source, 'formula');
  assert.equal(r.kcal, 2300);
  assert.equal(r.recent.loggedDays, 14);
});

test('stable weight on 2600 kcal moves the estimate up by a limited step each week until it gets there', () => {
  const h = history(3, () => 2600, () => 80);
  const first = adaptiveMaintenance({ ...base, ...h });
  assert.equal(first.source, 'data');
  assert.equal(first.updates, 1);
  assert.equal(first.kcal, 2300 + MAX_WEEKLY_STEP);

  const later = adaptiveMaintenance({ ...base, ...history(6, () => 2600, () => 80) });
  assert.equal(later.updates, 4);
  assert.ok(Math.abs(later.kcal - 2600) < 1e-6, String(later.kcal));
});

test('the estimate only changes on Mondays', () => {
  const h = history(4, () => 2600, () => 80);
  const monday = adaptiveMaintenance({ ...base, ...h });
  for (let i = 1; i < 7; i++) {
    const r = adaptiveMaintenance({ ...base, ...h, today: addDays(h.today, i) });
    assert.equal(r.kcal, monday.kcal, `day ${i}`);
  }
});

test('losing 0.5 kg a week on 2200 kcal measures about 2200 + 550 kcal', () => {
  // Weight falls linearly; the trend follows it with some lag, so give it time.
  const h = history(12, () => 2200, (i) => 85 - (0.5 * i) / 7);
  const r = adaptiveMaintenance({ ...base, ...h });
  assert.ok(Math.abs(r.kcal - 2750) < 60, String(r.kcal));
  assert.ok(Math.abs(r.recent.measured - 2750) < 60, String(r.recent.measured));
});

test('days without logs are left out, not counted as zero', () => {
  // Every third day unlogged: 14 of 21 logged.
  const h = history(8, (i) => (i % 3 === 2 ? null : 2600), () => 80);
  const r = adaptiveMaintenance({ ...base, ...h });
  assert.ok(Math.abs(r.kcal - 2600) < 1e-6, String(r.kcal));
  assert.equal(r.recent.missingDays, 7);
  assert.equal(r.recent.loggedDays, 14);
});

test('half-logged days are left out too', () => {
  const h = history(8, (i) => (i % 7 === 3 ? 300 : 2600), () => 80);
  const r = adaptiveMaintenance({ ...base, ...h });
  assert.ok(Math.abs(r.kcal - 2600) < 1e-6, String(r.kcal));
  assert.equal(r.recent.incompleteDays, 3);
});

test('with too few logged days a week keeps the estimate', () => {
  const h = history(8, (i) => (i % 2 ? null : 2600), () => 80);
  const r = adaptiveMaintenance({ ...base, ...h });
  assert.ok(r.recent.loggedDays < MIN_LOGGED_DAYS);
  assert.equal(r.source, 'formula');
  assert.equal(r.kcal, 2300);
});

test('without enough weigh-ins nothing is measured', () => {
  const h = history(6, () => 2600, () => 80);
  h.weighIns = h.weighIns.filter((_, i) => i % 7 === 0);
  const r = adaptiveMaintenance({ ...base, ...h });
  assert.equal(r.source, 'formula');
});

test('a measured value below resting expenditure is not believed', () => {
  // 1200 kcal and stable weight: the logs miss food, the body does not run on 1200.
  const r = adaptiveMaintenance({ ...base, ...history(10, () => 1200, () => 80) });
  assert.equal(r.kcal, base.resting);
});

test('days not logged before logging began do not count as missing', () => {
  const h = history(1, () => 2600, () => 80);
  const r = adaptiveMaintenance({ ...base, ...h });
  assert.equal(r.recent.missingDays, 0);
  assert.equal(r.recent.loggedDays, 7);
});

test('days marked as incomplete are left out whatever they hold', () => {
  // A low but plausible 1500 kcal every Wednesday would drag the estimate down; marked, it does not.
  const h = history(8, (i) => (i % 7 === 2 ? 1500 : 2600), () => 80);
  const marked = h.intake.filter((_, i) => i % 7 === 2).map((d) => d.date);
  const unmarked = adaptiveMaintenance({ ...base, ...h });
  assert.ok(unmarked.kcal < 2500, String(unmarked.kcal));
  const r = adaptiveMaintenance({ ...base, ...h, incompleteDays: marked });
  assert.ok(Math.abs(r.kcal - 2600) < 1e-6, String(r.kcal));
  assert.equal(r.recent.markedDays, 3);
  assert.equal(r.recent.loggedDays, 18);
});
