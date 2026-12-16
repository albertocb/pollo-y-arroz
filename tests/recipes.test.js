const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { createFood, findFoodByBarcode, searchFoods } = require('../.tmp-test/repositories/foods');
const { createBatch, getBatch } = require('../.tmp-test/repositories/batches');
const { createRecipe, updateRecipe, setRecipeAmounts, getRecipe, listRecipes, deleteRecipe, recipeFromBatch } = require('../.tmp-test/repositories/recipes');
const { changesFromRecipe, scaleAmounts } = require('../.tmp-test/domain/nutrition/recipe');
const { OFF_SOURCE } = require('../.tmp-test/sources/openFoodFacts');

async function freshDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  return db;
}

function pantry(db) {
  return {
    chickpeas: createFood(db, { name: 'Garbanzos', state: 'raw', kcal: 378, protein: 20.5, carbs: 63, fat: 6, fiber: 12.2 }),
    chicken: createFood(db, { name: 'Pechuga de pollo', state: 'raw', kcal: 120, protein: 22.5, carbs: 0, fat: 2.6 }),
    carrot: createFood(db, { name: 'Zanahoria', state: 'raw', kcal: 41, protein: 0.9, carbs: 9.6, fat: 0.2, fiber: 2.8 }),
    oil: createFood(db, { name: 'Aceite de oliva', state: 'ready', kcal: 884, protein: 0, carbs: 0, fat: 100 }),
  };
}

test('a recipe keeps its usual raw amounts and adds them up', async () => {
  const db = await freshDb();
  const f = pantry(db);
  const id = createRecipe(db, {
    name: '  Garbanzos con pollo ',
    freezes: 'well',
    notes: 'Olla a presión',
    ingredients: [
      { foodId: f.chickpeas, rawGrams: 500 },
      { foodId: f.chicken, rawGrams: 600 },
      { foodId: f.oil, rawGrams: 30 },
    ],
  });
  const r = getRecipe(db, id);
  assert.equal(r.name, 'Garbanzos con pollo');
  assert.equal(r.freezes, 'well');
  assert.deepEqual(r.ingredients.map((i) => [i.name, i.rawGrams]), [['Garbanzos', 500], ['Pechuga de pollo', 600], ['Aceite de oliva', 30]]);
  assert.ok(Math.abs(r.total.kcal - (1890 + 720 + 265.2)) < 1e-9);
  assert.equal(r.timesCooked, 0);
  assert.equal(r.lastBatch, null);
  assert.throws(() => createRecipe(db, { name: '', ingredients: [{ foodId: f.oil, rawGrams: 10 }] }));
  assert.throws(() => createRecipe(db, { name: 'Vacía', ingredients: [] }));
  assert.throws(() => createRecipe(db, { name: 'Cero', ingredients: [{ foodId: f.oil, rawGrams: 0 }] }));
});

test('a batch from a recipe can change amounts without touching the recipe', async () => {
  const db = await freshDb();
  const f = pantry(db);
  const recipeId = createRecipe(db, { name: 'Garbanzos', ingredients: [{ foodId: f.chickpeas, rawGrams: 500 }, { foodId: f.carrot, rawGrams: 200 }, { foodId: f.oil, rawGrams: 30 }] });
  const batchId = createBatch(db, {
    name: 'Garbanzos',
    cookedGrams: 2400,
    portions: 6,
    cookedOn: '2026-12-15',
    recipeId,
    ingredients: [{ foodId: f.chickpeas, rawGrams: 500 }, { foodId: f.carrot, rawGrams: 350 }, { foodId: f.chicken, rawGrams: 600 }],
  });
  const batch = getBatch(db, batchId);
  assert.equal(batch.recipe.id, recipeId);
  const recipe = getRecipe(db, recipeId);
  assert.deepEqual(recipe.ingredients.map((i) => i.rawGrams), [500, 200, 30]);
  assert.deepEqual(changesFromRecipe(recipe.ingredients, batch.ingredients).map((c) => [c.kind, c.name]), [['more', 'Zanahoria'], ['left_out', 'Aceite de oliva'], ['added', 'Pechuga de pollo']]);
  assert.equal(recipe.timesCooked, 1);
  assert.equal(recipe.lastBatch.portions, 6);
  assert.equal(recipe.lastBatch.cookedGrams, 2400);
  assert.equal(listRecipes(db)[0].lastCookedOn, '2026-12-15');

  // "Keep these amounts in the recipe" replaces only the amounts.
  updateRecipe(db, recipeId, { ...recipe, freezes: 'ok' });
  setRecipeAmounts(db, recipeId, batch.ingredients);
  const updated = getRecipe(db, recipeId);
  assert.equal(updated.freezes, 'ok');
  assert.deepEqual(updated.ingredients.map((i) => [i.name, i.rawGrams]), [['Garbanzos', 500], ['Zanahoria', 350], ['Pechuga de pollo', 600]]);
});

test('a batch remembers how many times the recipe it is, so scaling alone is no change', async () => {
  const db = await freshDb();
  const f = pantry(db);
  const recipeId = createRecipe(db, { name: 'G', ingredients: [{ foodId: f.chickpeas, rawGrams: 500 }, { foodId: f.carrot, rawGrams: 200 }] });
  const batchId = createBatch(db, { name: 'G', cookedGrams: 2000, cookedOn: '2026-12-15', recipeId, recipeScale: 1.5, ingredients: [{ foodId: f.chickpeas, rawGrams: 750 }, { foodId: f.carrot, rawGrams: 400 }] });
  const batch = getBatch(db, batchId);
  assert.equal(batch.recipeScale, 1.5);
  const changes = changesFromRecipe(scaleAmounts(getRecipe(db, recipeId).ingredients, batch.recipeScale), batch.ingredients);
  assert.deepEqual(changes.map((c) => [c.kind, c.name, c.recipeGrams]), [['more', 'Zanahoria', 300]]);
  // Without a recipe the scale means nothing and stays 1.
  assert.equal(getBatch(db, createBatch(db, { name: 'X', cookedGrams: 1, cookedOn: '2026-12-15', recipeScale: 2, ingredients: [{ foodId: f.oil, rawGrams: 1 }] })).recipeScale, 1);
});

test('a v0.1 batch can become a recipe; deleting the recipe keeps the batch', async () => {
  const db = await freshDb();
  const f = pantry(db);
  const batchId = createBatch(db, { name: 'Pollo con zanahoria', cookedGrams: 1000, cookedOn: '2026-12-10', ingredients: [{ foodId: f.chicken, rawGrams: 800 }, { foodId: f.carrot, rawGrams: 300 }] });
  const recipeId = recipeFromBatch(db, batchId);
  assert.equal(recipeFromBatch(db, batchId), recipeId, 'a second tap does not duplicate it');
  assert.equal(getBatch(db, batchId).recipe.name, 'Pollo con zanahoria');
  assert.deepEqual(getRecipe(db, recipeId).ingredients.map((i) => i.rawGrams), [800, 300]);
  assert.equal(listRecipes(db).length, 1);

  deleteRecipe(db, recipeId);
  assert.equal(getRecipe(db, recipeId), undefined);
  const batch = getBatch(db, batchId);
  assert.equal(batch.recipe, null);
  assert.equal(batch.ingredients.length, 2);
});

test('recipes list the most recently cooked first', async () => {
  const db = await freshDb();
  const f = pantry(db);
  const a = createRecipe(db, { name: 'A', ingredients: [{ foodId: f.oil, rawGrams: 10 }] });
  const b = createRecipe(db, { name: 'B', ingredients: [{ foodId: f.oil, rawGrams: 10 }] });
  createBatch(db, { name: 'A', cookedGrams: 100, cookedOn: '2099-01-01', recipeId: a, ingredients: [{ foodId: f.oil, rawGrams: 10 }] });
  assert.deepEqual(listRecipes(db).map((r) => r.id), [a, b]);
});

test('a scanned product is found by its barcode, and scanning it again corrects it', async () => {
  const db = await freshDb();
  const id = createFood(db, { name: 'Yogur griego', brand: 'Hacendado', state: 'ready', kcal: 121, protein: 3.5, carbs: 5.2, fat: 9.6, barcode: '8480000123459', source: OFF_SOURCE });
  const found = findFoodByBarcode(db, '8480000123459');
  assert.equal(found.id, id);
  assert.equal(found.source, OFF_SOURCE);
  assert.equal(findFoodByBarcode(db, '0000000000000'), undefined);
  const again = createFood(db, { name: 'Yogur griego natural', brand: 'Hacendado', state: 'ready', kcal: 120, protein: 3.6, carbs: 5, fat: 9.5, barcode: '8480000123459' });
  assert.equal(again, id);
  assert.equal(findFoodByBarcode(db, '8480000123459').kcal, 120);
  assert.equal(findFoodByBarcode(db, '8480000123459').source, 'user');
  // Foods without a barcode never clash.
  createFood(db, { name: 'Sin código', state: 'raw', kcal: 1, protein: 0, carbs: 0, fat: 0 });
  createFood(db, { name: 'Sin código', state: 'raw', kcal: 1, protein: 0, carbs: 0, fat: 0 });
  assert.equal(searchFoods(db, 'sin codigo').length, 2);
  assert.equal(searchFoods(db, 'hacendado')[0].id, id, 'the brand is searchable');
});
