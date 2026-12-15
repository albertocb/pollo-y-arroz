const test = require('node:test');
const assert = require('node:assert/strict');
const { isLosingTooFast, averageDailyProtein, isProteinShort } = require('../.tmp-test/domain/targets/warnings');

test('losing more than 1 % a week warns; 1 % or slower does not', () => {
  assert.equal(isLosingTooFast(-0.012), true);
  assert.equal(isLosingTooFast(-0.01), false);
  assert.equal(isLosingTooFast(0.003), false);
  assert.equal(isLosingTooFast(null), false);
});

test('protein is judged only with 3 logged days, against 1.6 g/kg', () => {
  assert.equal(averageDailyProtein([{ protein: 100 }, { protein: 120 }]), null);
  const avg = averageDailyProtein([{ protein: 100 }, { protein: 120 }, { protein: 140 }]);
  assert.equal(avg, 120);
  assert.equal(isProteinShort(avg, 80), true); // 1.5 g/kg
  assert.equal(isProteinShort(130, 80), false); // 1.625 g/kg
  assert.equal(isProteinShort(null, 80), false);
});
