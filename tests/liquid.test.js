const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const { amountLabel, amountText, estimateDensity, labelValue, litresText, packMl, per100gFromMl, toGrams } = require('../.tmp-test/domain/nutrition/liquid');
const { scaleAmounts } = require('../.tmp-test/domain/nutrition/recipe');
const { createFood, getFood } = require('../.tmp-test/repositories/foods');
const { entriesForDate, logFood } = require('../.tmp-test/repositories/log');
const { createBatch, getBatch } = require('../.tmp-test/repositories/batches');
const { createRecipe, getRecipe } = require('../.tmp-test/repositories/recipes');
const { getPattern, saveMealAsPattern, suggestMeal } = require('../.tmp-test/repositories/patterns');

const NONE = { protein: 0, carbs: 0, fat: 0 };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
async function openDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client);
  await migrate(db);
  return db;
}
/** Saves a product as the form does from a label per 100 ml. */
function bottle(db, name, label, ml) {
  const density = estimateDensity(name, label, true);
  const per100g = Object.fromEntries(Object.entries(label).map(([k, v]) => [k, per100gFromMl(v, density)]));
  return createFood(db, { name, state: 'ready', ...per100g, density, packGrams: ml * density });
}
const MILK = { kcal: 50, protein: 3.6, carbs: 4.8, fat: 1.8 };
const OIL = { kcal: 824, protein: 0, carbs: 0, fat: 91.6 };

test('litres are read as printed, and ml typed as litres are refused', () => {
  assert.equal(packMl(1.136), 1136);
  assert.equal(packMl(0.33), 330);
  assert.equal(packMl(1136), null);
  assert.equal(packMl(0), null);
  assert.equal(packMl(null), null);
  assert.equal(litresText(1136), '1,136');
});

test('the density comes from the name, or from the fat of an oil sold under a brand', () => {
  const by = (name, label = NONE, perMl = true) => estimateDensity(name, label, perMl);
  assert.equal(by('British Semi Skimmed Milk'), 1.03);
  assert.equal(by('Leche semidesnatada'), 1.03);
  assert.equal(by('Extra Virgin Olive Oil'), 0.92);
  assert.equal(by('Aceite de oliva'), 0.92);
  assert.equal(by('Filippo Berio', OIL), 0.92);
  assert.equal(by('Vanilla Ice Cream', NONE, false), 0.56);
  assert.equal(by('Sparkling water'), 1);
  // Not inside another word, and never less than what is dissolved in it.
  assert.equal(by('Boiled ginger drink'), 1);
  assert.equal(by('Glucose', { protein: 0, carbs: 110, fat: 0 }), 1.1);
  assert.equal(by('Glucose', { protein: 0, carbs: 99, fat: 0 }, false), 1);
});

test('drunk by volume the label is exact; weighed, the density counts', async () => {
  const db = await openDb();
  const milk = getFood(db, bottle(db, 'Milk', MILK, 1136));
  near(milk.packGrams, 1170.08);
  assert.equal(labelValue(milk.protein, milk.density), 3.6);
  logFood(db, { date: '2026-12-25', meal: 'breakfast', foodId: milk.id, grams: toGrams(200, 'ml', milk.density) });
  const oil = getFood(db, bottle(db, 'Olive oil', OIL, 500));
  logFood(db, { date: '2026-12-25', meal: 'lunch', foodId: oil.id, grams: toGrams(100, 'g', oil.density) });
  const [a, b] = entriesForDate(db, '2026-12-25');
  near(a.kcal, 100);
  near(a.protein, 7.2);
  assert.equal(amountLabel(a.grams, a.density), '200 ml');
  // 100 g of oil are 108.7 ml: 896 kcal, not the 824 of 100 ml.
  near(b.kcal, 895.65, 0.01);
});

test('a label of pure oil is accepted, rounding included', async () => {
  const db = await openDb();
  for (const fat of [91, 92, 93, 100]) assert.ok(bottle(db, `Oil ${fat}`, { ...OIL, fat }, 1000));
  assert.throws(() => createFood(db, { name: 'x', state: 'ready', kcal: 1, protein: 0, carbs: 0, fat: 1, density: 0 }));
});

test('recipes, batches and patterns keep the ml of a liquid and add up its label', async () => {
  const db = await openDb();
  const id = bottle(db, 'Milk', MILK, 1136);
  const rice = createFood(db, { name: 'Rice', state: 'raw', kcal: 350, protein: 7, carbs: 78, fat: 1 });
  const ingredients = [{ foodId: id, rawGrams: toGrams(500, 'ml', 1.03) }, { foodId: rice, rawGrams: 100 }];
  const recipe = getRecipe(db, createRecipe(db, { name: 'Rice pudding', ingredients }));
  near(recipe.total.kcal, 600);
  const doubled = scaleAmounts(recipe.ingredients, 2).map((i) => amountLabel(i.rawGrams, i.density));
  assert.deepEqual(doubled, ['1.000 ml', '200 g']);
  const batch = getBatch(db, createBatch(db, { name: 'Rice pudding', cookedGrams: 500, cookedOn: '2026-12-25', ingredients }));
  near(batch.kcal, 600);
  assert.deepEqual(batch.ingredients.map((i) => amountLabel(i.rawGrams, i.density)), ['500 ml', '100 g']);
  logFood(db, { date: '2026-12-25', meal: 'breakfast', foodId: id, grams: toGrams(200, 'ml', 1.03) });
  saveMealAsPattern(db, '2026-12-25', 'breakfast', 'weekday', '2026-12-25');
  const item = getPattern(db, 'weekday').find((s) => s.meal === 'breakfast').items[0];
  assert.equal(amountText(item.grams, 'ml', item.density), '200');
  const [line] = suggestMeal(db, '2026-12-28', 'breakfast');
  assert.equal(line.density, 1.03);
  near(line.perGram.kcal * line.grams, 100);
});

test('what is weighed reads as before', () => {
  assert.equal(amountLabel(150), '150 g');
  assert.equal(amountText(12.5, 'g', null), '12,5');
  assert.equal(amountText(206.00000000000003, 'g', 1.03), '206');
  assert.equal(toGrams(150, 'ml', null), 150);
});
