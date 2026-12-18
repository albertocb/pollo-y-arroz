const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { batchTotal, portionByWeight, rounded, scale } = require('../.tmp-test/domain/nutrition/batch');
const { computeTargets, fiberTarget } = require('../.tmp-test/domain/targets/targets');
const { createFood, getFood, setFoodFiber } = require('../.tmp-test/repositories/foods');
const { createBatch } = require('../.tmp-test/repositories/batches');
const { logBatchPortion, logFood, entriesForDate, totalOf } = require('../.tmp-test/repositories/log');

async function freshDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  return db;
}

test('a food without fibre data counts as 0 and marks the result as partial', () => {
  assert.equal(scale({ kcal: 100, protein: 1, carbs: 20, fat: 1, fiber: 3 }, 200).fiberPartial, false);
  assert.equal(scale({ kcal: 100, protein: 20, carbs: 0, fat: 1, fiber: 0 }, 200).fiberPartial, false);
  const unknown = scale({ kcal: 100, protein: 1, carbs: 20, fat: 1, fiber: null }, 200);
  assert.deepEqual([unknown.fiber, unknown.fiberPartial], [0, true]);
  assert.equal(scale({ kcal: 100, protein: 1, carbs: 20, fat: 1, fiber: 0, fiberKnown: false }, 200).fiberPartial, true);
  // Old callers leaving fibre out entirely are treated as no data, too.
  assert.equal(scale({ kcal: 100, protein: 1, carbs: 20, fat: 1 }, 100).fiberPartial, true);
});

test('one ingredient without fibre makes the batch and its portions partial', () => {
  const total = batchTotal([
    { rawGrams: 500, per100g: { kcal: 360, protein: 7, carbs: 79, fat: 0.6, fiber: 1.3 } },
    { rawGrams: 200, per100g: { kcal: 40, protein: 1, carbs: 8, fat: 0, fiber: null } },
  ]);
  assert.ok(Math.abs(total.fiber - 6.5) < 1e-9);
  assert.equal(total.fiberPartial, true);
  assert.equal(portionByWeight(total, 1400, 350).fiberPartial, true);
  assert.equal(rounded(total).fiberPartial, true);
});

test('the fibre target is 14 g per 1000 kcal, never below 25 g', () => {
  assert.equal(fiberTarget(1500), 25);
  assert.equal(fiberTarget(2000), 28);
  assert.equal(fiberTarget(3000), 42);
  const t = computeTargets({ sex: 'male', birthDate: '1990-01-01', heightCm: 180, activity: 'moderate', phase: 'maintain', ratePctPerWeek: 0, kg: 80, today: '2026-12-17' });
  assert.equal(t.fiber, fiberTarget(t.kcal));
});

test('an empty fibre field is saved as no data, not as 0 g', async () => {
  const db = await freshDb();
  const none = getFood(db, createFood(db, { name: 'Pan de molde', state: 'ready', kcal: 250, protein: 9, carbs: 45, fat: 3, fiber: null }));
  const zero = getFood(db, createFood(db, { name: 'Pechuga', state: 'raw', kcal: 106, protein: 24, carbs: 0, fat: 1.1, fiber: 0 }));
  assert.deepEqual([none.fiber, none.fiberKnown], [0, false]);
  assert.deepEqual([zero.fiber, zero.fiberKnown], [0, true]);
});

test('the day says how much fibre is known and fills in once the label is typed', async () => {
  const db = await freshDb();
  const bread = createFood(db, { name: 'Pan de molde', state: 'ready', kcal: 250, protein: 9, carbs: 45, fat: 3 });
  const lentils = createFood(db, { name: 'Lentejas', state: 'raw', kcal: 330, protein: 24, carbs: 48, fat: 1, fiber: 11 });
  logFood(db, { date: '2026-12-17', meal: 'breakfast', foodId: bread, grams: 80 });
  logFood(db, { date: '2026-12-17', meal: 'lunch', foodId: lentils, grams: 100 });
  let day = totalOf(entriesForDate(db, '2026-12-17'));
  assert.deepEqual([Math.round(day.fiber * 10) / 10, day.fiberPartial], [11, true]);

  setFoodFiber(db, bread, 5);
  assert.equal(getFood(db, bread).fiberKnown, true);
  day = totalOf(entriesForDate(db, '2026-12-17'));
  assert.deepEqual([Math.round(day.fiber * 10) / 10, day.fiberPartial], [15, false]);
});

test('a batch with an ingredient without fibre logs partial portions', async () => {
  const db = await freshDb();
  const rice = createFood(db, { name: 'Arroz', state: 'raw', kcal: 347, protein: 6.7, carbs: 77, fat: 1, fiber: 1.1 });
  const sauce = createFood(db, { name: 'Salsa', state: 'ready', kcal: 80, protein: 1, carbs: 10, fat: 4 });
  const batchId = createBatch(db, { name: 'Arroz con salsa', cookedGrams: 1000, cookedOn: '2026-12-17', ingredients: [{ foodId: rice, rawGrams: 400 }, { foodId: sauce, rawGrams: 200 }] });
  logBatchPortion(db, { date: '2026-12-17', meal: 'dinner', batchId, grams: 250 });
  assert.equal(entriesForDate(db, '2026-12-17')[0].fiberPartial, true);
});
