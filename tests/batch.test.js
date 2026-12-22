const test = require('node:test');
const assert = require('node:assert/strict');
const { batchTotal, portionByWeight, portionByFraction, rounded } = require('../.tmp-test/domain/nutrition/batch');

// Chicken breast and dry rice, raw, plus the cooking oil.
const chicken = { rawGrams: 1000, per100g: { kcal: 110, protein: 23, carbs: 0, fat: 1.5 } };
const rice = { rawGrams: 500, per100g: { kcal: 360, protein: 7, carbs: 79, fat: 0.6, fiber: 1.3 } };
const oil = { rawGrams: 30, per100g: { kcal: 884, protein: 0, carbs: 0, fat: 100 } };

test('a batch adds up its raw ingredients, oil included', () => {
  const total = batchTotal([chicken, rice, oil]);
  assert.ok(Math.abs(total.kcal - (1100 + 1800 + 265.2)) < 1e-9);
  assert.ok(Math.abs(total.protein - 265) < 1e-9);
  assert.ok(Math.abs(total.fat - 48) < 1e-9);
  assert.ok(Math.abs(total.fiber - 6.5) < 1e-9);
});

test('a weighed portion is its share of the cooked weight, whatever water was lost or gained', () => {
  const total = batchTotal([chicken, rice, oil]);
  // 1530 g raw became 2200 g cooked (the rice took up water).
  const portion = portionByWeight(total, 2200, 440);
  assert.ok(Math.abs(portion.protein - 53) < 1e-9);
});

test('a portion can be a fraction of the batch', () => {
  const total = batchTotal([chicken, rice, oil]);
  assert.ok(Math.abs(portionByFraction(total, 5).protein - 53) < 1e-9);
});

test('display rounding: kcal to 10, grams to 1', () => {
  assert.deepEqual(rounded({ kcal: 633.04, protein: 53.4, carbs: 79.2, fat: 9.6, fiber: 1.3, fiberPartial: false }), {
    kcal: 630, protein: 53, carbs: 79, fat: 10, fiber: 1, fiberPartial: false,
  });
});

test('impossible weights are refused', () => {
  const total = batchTotal([chicken]);
  assert.throws(() => portionByWeight(total, 0, 100), RangeError);
  assert.throws(() => portionByWeight(total, 1000, -1), RangeError);
});

test('what is left of a batch, in grams and containers', () => {
  const { remainingGrams, remainingPortions } = require('../.tmp-test/domain/nutrition/batch');
  assert.equal(remainingGrams(2000, 2100), 0);
  assert.equal(remainingPortions(2000, 5, 800), 3);
  assert.equal(remainingPortions(2000, 5, 500), 3.8);
});

test('a food without fibre data keeps the batch preview a lower bound, as the saved batch', () => {
  const { pickFood } = require('../.tmp-test/domain/nutrition/pickedFood');
  const nutella = pickFood({ id: 1, name: 'Nutella', state: 'ready', kcal: 539, protein: 6.3, carbs: 57.5, fat: 30.9, fiber: 0, fiberKnown: false });
  const oats = pickFood({ id: 2, name: 'Avena', state: 'raw', kcal: 375, protein: 13, carbs: 60, fat: 7, fiber: 10, fiberKnown: true });
  assert.equal(nutella.fiberKnown, false);
  const t = batchTotal([{ rawGrams: 100, per100g: nutella }, { rawGrams: 150, per100g: oats }]);
  assert.equal(t.fiber, 15);
  assert.equal(t.fiberPartial, true);
  // A draft saved before fiberKnown existed reads as known, as it did.
  const old = { foodId: 2, name: 'Avena', state: 'raw', kcal: 375, protein: 13, carbs: 60, fat: 7, fiber: 10 };
  assert.equal(batchTotal([{ rawGrams: 150, per100g: old }]).fiberPartial, false);
});
