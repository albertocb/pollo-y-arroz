const test = require('node:test');
const assert = require('node:assert/strict');
const { trendWeights, weeklyRate } = require('../.tmp-test/domain/energy/trend');

test('the first weigh-in starts the trend', () => {
  assert.deepEqual(trendWeights([{ date: '2026-01-01', kg: 80 }]), [{ date: '2026-01-01', kg: 80 }]);
});

test('a one-day water spike barely moves the trend', () => {
  const trend = trendWeights([
    { date: '2026-01-01', kg: 80 },
    { date: '2026-01-02', kg: 82 },
  ]);
  assert.ok(Math.abs(trend[1].kg - 80.2) < 1e-9);
});

test('weigh-ins are sorted, and a gap decays the trend as many days as it lasts', () => {
  const trend = trendWeights([
    { date: '2026-01-04', kg: 81 },
    { date: '2026-01-01', kg: 80 },
  ]);
  const keep = Math.pow(0.9, 3);
  assert.ok(Math.abs(trend[1].kg - (80 * keep + 81 * (1 - keep))) < 1e-9);
});

test('impossible weights are refused', () => {
  assert.throws(() => trendWeights([{ date: '2026-01-01', kg: 0 }]), RangeError);
});

test('weekly rate of a steady 0.5 %/week gain', () => {
  const trend = [];
  for (let d = 0; d <= 28; d++) {
    const date = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
    trend.push({ date, kg: 80 * (1 + (0.005 * d) / 7) });
  }
  const rate = weeklyRate(trend, 14);
  assert.ok(Math.abs(rate - 0.005) < 0.0002, `rate was ${rate}`);
});

test('no rate without enough history', () => {
  assert.equal(weeklyRate([{ date: '2026-01-01', kg: 80 }]), null);
  assert.equal(weeklyRate([{ date: '2026-01-01', kg: 80 }, { date: '2026-01-05', kg: 80 }], 14), null);
});
