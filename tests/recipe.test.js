const test = require('node:test');
const assert = require('node:assert/strict');
const { changesFromRecipe, scaleAmounts } = require('../.tmp-test/domain/nutrition/recipe');

const recipe = [
  { foodId: 1, name: 'Garbanzos', rawGrams: 500 },
  { foodId: 2, name: 'Pechuga de pollo', rawGrams: 600 },
  { foodId: 3, name: 'Zanahoria', rawGrams: 200 },
  { foodId: 4, name: 'Aceite de oliva', rawGrams: 30 },
];

test('a batch identical to its recipe has no changes, scale wobble included', () => {
  const batch = recipe.map((i) => ({ ...i, rawGrams: i.rawGrams + 1 }));
  assert.deepEqual(changesFromRecipe(recipe, batch), []);
});

test('more, less, left out and added are told apart, in the recipe order', () => {
  const batch = [
    { foodId: 1, name: 'Garbanzos', rawGrams: 500 },
    { foodId: 2, name: 'Pechuga de pollo', rawGrams: 450 },
    { foodId: 3, name: 'Zanahoria', rawGrams: 350 },
    { foodId: 5, name: 'Chorizo', rawGrams: 100 },
  ];
  assert.deepEqual(
    changesFromRecipe(recipe, batch).map((c) => [c.kind, c.foodId]),
    [['less', 2], ['more', 3], ['left_out', 4], ['added', 5]],
  );
});

test('the same food twice counts as its sum', () => {
  const batch = [...recipe.slice(0, 3), { foodId: 4, name: 'Aceite de oliva', rawGrams: 20 }, { foodId: 4, name: 'Aceite de oliva', rawGrams: 10 }];
  assert.deepEqual(changesFromRecipe(recipe, batch), []);
});

test('a double batch doubles every amount', () => {
  assert.deepEqual(scaleAmounts(recipe, 2).map((i) => i.rawGrams), [1000, 1200, 400, 60]);
  assert.deepEqual(scaleAmounts([{ rawGrams: 33 }], 1.5), [{ rawGrams: 50 }]);
  assert.throws(() => scaleAmounts(recipe, 0));
});
