const test = require('node:test');
const assert = require('node:assert/strict');
const { ageOn, mifflinStJeor, katchMcArdle } = require('../.tmp-test/domain/energy/bootstrap');
const { PHASE_RATES, dailyAdjustment, isRateOutsideBand } = require('../.tmp-test/domain/targets/phases');
const { computeTargets } = require('../.tmp-test/domain/targets/targets');

const base = {
  sex: 'male',
  birthDate: '1996-06-15',
  heightCm: 178,
  activity: 'moderate',
  phase: 'maintain',
  ratePctPerWeek: 0,
  kg: 80,
  today: '2026-12-15',
};

test('age counts whole years, the birthday included', () => {
  assert.equal(ageOn('1996-06-15', '2026-06-14'), 29);
  assert.equal(ageOn('1996-06-15', '2026-06-15'), 30);
});

test('Mifflin-St Jeor and Katch-McArdle give the published values', () => {
  // 10·80 + 6.25·178 − 5·30 + 5
  assert.equal(mifflinStJeor({ sex: 'male', kg: 80, heightCm: 178, age: 30 }), 1767.5);
  assert.equal(mifflinStJeor({ sex: 'female', kg: 60, heightCm: 165, age: 30 }), 1320.25);
  assert.ok(Math.abs(katchMcArdle({ kg: 80, bodyFatPct: 15 }) - (370 + 21.6 * 68)) < 1e-9);
});

test('every default rate lies in its phase band', () => {
  for (const [phase, rates] of Object.entries(PHASE_RATES)) {
    assert.equal(isRateOutsideBand(phase, rates.default), false, phase);
    for (const option of rates.options) assert.equal(isRateOutsideBand(phase, option), false, `${phase} ${option}`);
  }
  assert.equal(isRateOutsideBand('bulk', 1), true);
  assert.equal(isRateOutsideBand('cut', -1.5), true);
});

test('0.5 %/week of 80 kg is about 440 kcal a day', () => {
  assert.ok(Math.abs(dailyAdjustment(-0.5, 80) + 440) < 1e-9);
});

test('maintenance: kcal rounded to 10 with a ±10 % band, protein 1.8 g/kg', () => {
  const t = computeTargets(base);
  assert.equal(t.maintenance, Math.round((1767.5 * 1.55) / 10) * 10); // 2740
  assert.equal(t.kcal, t.maintenance);
  assert.equal(t.kcalLow, 2470);
  assert.equal(t.kcalHigh, 3010);
  assert.equal(t.protein, 144);
  assert.equal(t.fat, Math.round((2739.625 * 0.25) / 9));
  assert.equal(t.floored, false);
});

test('bulk and cut move the target by the rate', () => {
  const bulk = computeTargets({ ...base, phase: 'bulk', ratePctPerWeek: 0.25 });
  const cut = computeTargets({ ...base, phase: 'cut', ratePctPerWeek: -0.5 });
  assert.equal(bulk.kcal, Math.round((2739.625 + 220) / 10) * 10);
  assert.equal(cut.kcal, Math.round((2739.625 - 440) / 10) * 10);
  assert.equal(cut.protein, 176); // 2.2 g/kg without a body fat estimate
  assert.equal(computeTargets({ ...base, phase: 'cut', ratePctPerWeek: -0.5, bodyFatPct: 15 }).protein, 170); // 2.5 g/kg of 68 kg lean
});

test('the target never drops below resting expenditure', () => {
  const t = computeTargets({ ...base, activity: 'sedentary', phase: 'cut', ratePctPerWeek: -3 });
  assert.equal(t.floored, true);
  assert.equal(t.kcal, Math.round(1767.5 / 10) * 10);
  assert.equal(t.rateOutsideBand, true);
});

test('carbs fill what protein and fat leave, never below 0', () => {
  const t = computeTargets(base);
  assert.ok(Math.abs(t.protein * 4 + t.fat * 9 + t.carbs * 4 - t.kcal) < 15);
});

test('a measured maintenance replaces the formula and narrows the band', () => {
  const formula = computeTargets(base);
  assert.equal(formula.maintenanceSource, 'formula');
  assert.ok(Math.abs(formula.kcalHigh - formula.kcal * 1.1) <= 10);
  const measured = computeTargets({ ...base, measuredMaintenance: 3000 });
  assert.equal(measured.maintenanceSource, 'data');
  assert.equal(measured.maintenance, 3000);
  assert.equal(measured.kcal, 3000);
  assert.equal(measured.kcalLow, 2850);
  assert.equal(measured.kcalHigh, 3150);
  // The floor at resting expenditure still holds.
  const low = computeTargets({ ...base, phase: 'cut', ratePctPerWeek: -1, measuredMaintenance: 1900 });
  assert.equal(low.floored, true);
});
