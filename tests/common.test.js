const test = require('node:test');
const assert = require('node:assert/strict');
const { addDays, isValidDate, localDate } = require('../.tmp-test/domain/common/dates');
const { formatNumber, parseDecimal } = require('../.tmp-test/domain/common/numbers');
const { mealForHour } = require('../.tmp-test/domain/nutrition/meals');

test('dates are local calendar days', () => {
  assert.equal(localDate(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
});

test('only real dates are valid', () => {
  assert.equal(isValidDate('1996-06-15'), true);
  assert.equal(isValidDate('1996-02-30'), false);
  assert.equal(isValidDate('15/06/1996'), false);
});

test('decimals read with comma or point', () => {
  assert.equal(parseDecimal('72,4'), 72.4);
  assert.equal(parseDecimal(' 150 '), 150);
  assert.equal(parseDecimal('1.5'), 1.5);
  assert.equal(parseDecimal(''), null);
  assert.equal(parseDecimal('abc'), null);
  assert.equal(parseDecimal('-3'), null);
});

test('numbers are shown in Spanish style', () => {
  assert.equal(formatNumber(2100), '2.100');
  assert.equal(formatNumber(980), '980');
  assert.equal(formatNumber(72.44, 1), '72,4');
  assert.equal(formatNumber(-0.25, 2), '−0,25');
});

test('the meal follows the Spanish timetable', () => {
  assert.equal(mealForHour(8), 'breakfast');
  assert.equal(mealForHour(14), 'lunch');
  assert.equal(mealForHour(18), 'snack');
  assert.equal(mealForHour(21), 'dinner');
});

test('a date typed as digits gets its dashes', () => {
  const { typeDate } = require('../.tmp-test/domain/common/dates');
  assert.equal(typeDate('1995'), '1995');
  assert.equal(typeDate('19950'), '1995-0');
  assert.equal(typeDate('19950321'), '1995-03-21');
  assert.equal(typeDate('1995-03-21'), '1995-03-21');
  assert.equal(typeDate('1995-03-219'), '1995-03-21');
});
