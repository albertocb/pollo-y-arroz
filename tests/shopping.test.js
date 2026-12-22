const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { createFood, getFood } = require('../.tmp-test/repositories/foods');
const { createBatch } = require('../.tmp-test/repositories/batches');
const { createQuickBatch, createRecipe } = require('../.tmp-test/repositories/recipes');
const { addToShopping, listShopping, removeFromShopping, clearShopping } = require('../.tmp-test/repositories/shopping');

async function freshDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  return db;
}

function pantry(db) {
  return {
    chicken: createFood(db, { name: 'Chicken breast fillets', state: 'raw', kcal: 106, protein: 24, carbs: 0, fat: 1.1, barcode: '4088600000001' }),
    rice: createFood(db, { name: 'Basmati rice', state: 'raw', kcal: 355, protein: 8, carbs: 78, fat: 1, barcode: '4088600000002' }),
    broccoli: createFood(db, { name: 'Broccoli', state: 'raw', kcal: 34, protein: 2.8, carbs: 4.4, fat: 0.4, fiber: 2.6 }),
    oil: createFood(db, { name: 'Olive oil', state: 'ready', kcal: 899, protein: 0, carbs: 0, fat: 99.9 }),
  };
}

test('the shop list holds each food once, the last scanned first', async () => {
  const db = await freshDb();
  const f = pantry(db);
  addToShopping(db, f.chicken, '2026-12-20T10:00:00.000Z');
  addToShopping(db, f.rice, '2026-12-20T10:00:05.000Z');
  // Two packs of chicken: still one line, now on top.
  addToShopping(db, f.chicken, '2026-12-20T10:00:09.000Z');
  const list = listShopping(db);
  assert.deepEqual(list.map((i) => i.name), ['Chicken breast fillets', 'Basmati rice']);
  assert.equal(list[0].addedAt, '2026-12-20T10:00:09.000Z');
  assert.equal(list[0].protein, 24);
});

test('a batch takes the foods it uses off the list, and only those', async () => {
  const db = await freshDb();
  const f = pantry(db);
  for (const id of [f.chicken, f.rice, f.broccoli]) addToShopping(db, id);
  createBatch(db, { name: 'Pollo con arroz', cookedGrams: 1800, cookedOn: '2026-12-21', ingredients: [{ foodId: f.chicken, rawGrams: 600 }, { foodId: f.rice, rawGrams: 400 }, { foodId: f.oil, rawGrams: 15 }] });
  assert.deepEqual(listShopping(db).map((i) => i.id), [f.broccoli]);
  // A quick batch goes through the same path.
  createQuickBatch(db, { name: 'Brócoli al vapor', foodId: f.broccoli, rawGrams: 500, cookedGrams: 450, cookedOn: '2026-12-21', saveAsRecipe: false });
  assert.deepEqual(listShopping(db), []);
});

test('writing a recipe does not take anything off the list: nothing was cooked', async () => {
  const db = await freshDb();
  const f = pantry(db);
  addToShopping(db, f.rice);
  createRecipe(db, { name: 'Arroz', ingredients: [{ foodId: f.rice, rawGrams: 300 }] });
  assert.equal(listShopping(db).length, 1);
});

test('foods are taken off by hand or all at once, and stay saved as foods', async () => {
  const db = await freshDb();
  const f = pantry(db);
  for (const id of [f.chicken, f.rice, f.broccoli]) addToShopping(db, id);
  removeFromShopping(db, [f.rice]);
  removeFromShopping(db, []);
  assert.deepEqual(listShopping(db).map((i) => i.id).sort(), [f.chicken, f.broccoli].sort());
  clearShopping(db);
  assert.deepEqual(listShopping(db), []);
  assert.equal(getFood(db, f.rice).name, 'Basmati rice');
});
