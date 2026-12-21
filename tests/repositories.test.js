const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { getProfile, saveProfile } = require('../.tmp-test/repositories/profile');
const { saveWeighIn, listWeighIns, deleteWeighIn } = require('../.tmp-test/repositories/weighIns');
const { seedGenericFoods, createFood, searchFoods, recentFoods, getGenericFood, getFood, setFoodPackGrams } = require('../.tmp-test/repositories/foods');
const { createBatch, listActiveBatches, getBatch, finishBatch } = require('../.tmp-test/repositories/batches');
const { logFood, logBatchPortion, entriesForDate, deleteEntry, totalOf, proteinByDay } = require('../.tmp-test/repositories/log');
const { GENERIC_FOODS } = require('../.tmp-test/sources/genericFoods');

async function freshDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  return db;
}

const byKey = (db, key) => db.select().from(schema.foods).all().find((f) => f.genericKey === key);

test('the profile is one row that saving updates', async () => {
  const db = await freshDb();
  assert.equal(getProfile(db), undefined);
  saveProfile(db, { sex: 'female', birthDate: '1995-03-02', heightCm: 165, activity: 'moderate', phase: 'cut', ratePctPerWeek: -0.5 });
  saveProfile(db, { sex: 'female', birthDate: '1995-03-02', heightCm: 166, activity: 'moderate', phase: 'bulk', ratePctPerWeek: 0.25 });
  const p = getProfile(db);
  assert.equal(p.heightCm, 166);
  assert.equal(p.phase, 'bulk');
  assert.equal(db.select().from(schema.profile).all().length, 1);
});

test('one weigh-in per day, sorted by date', async () => {
  const db = await freshDb();
  saveWeighIn(db, '2026-12-02', 80.4);
  saveWeighIn(db, '2026-12-01', 80.9);
  saveWeighIn(db, '2026-12-02', 80.1);
  assert.deepEqual(listWeighIns(db), [
    { date: '2026-12-01', kg: 80.9 },
    { date: '2026-12-02', kg: 80.1 },
  ]);
  assert.throws(() => saveWeighIn(db, '2026-12-03', 0));
  deleteWeighIn(db, '2026-12-01');
  assert.equal(listWeighIns(db).length, 1);
});

test('generic foods are seeded once and refreshed in the phone language', async () => {
  const db = await freshDb();
  seedGenericFoods(db, 'es');
  seedGenericFoods(db, 'en');
  const all = db.select().from(schema.foods).all();
  assert.equal(all.length, GENERIC_FOODS.length);
  assert.equal(byKey(db, 'banana').name, 'Banana');
  seedGenericFoods(db, 'es');
  assert.equal(byKey(db, 'banana').name, 'Plátano');
  // The quick batch offers this oil by its key.
  assert.equal(getGenericFood(db, 'olive_oil').name, 'Aceite de oliva');
  assert.equal(getGenericFood(db, 'nope'), undefined);
});

test('every generic food is coherent: macros fit in 100 g and roughly explain the kcal', () => {
  for (const f of GENERIC_FOODS) {
    assert.ok(f.protein + f.carbs + f.fat + f.fiber <= 100.5, f.key);
    // EU label style: carbohydrates without fibre; fibre gives 2 kcal/g. Alcohol carries kcal in no macro;
    // the rest must be within ~12 % (or 8 kcal for vegetables). CoFID foods are computed exactly so.
    const fromMacros = f.protein * 4 + f.carbs * 4 + f.fiber * 2 + f.fat * 9;
    if (f.source === 'cofid' && !['red_wine'].includes(f.key)) assert.ok(Math.abs(fromMacros - f.kcal) <= 1, `${f.key}: ${fromMacros} vs ${f.kcal}`);
    assert.ok(f.source === 'usda' ? f.ref === null : /^\d{2}-\d{3,4}$/.test(f.ref), `${f.key} must name its CoFID code`);
    if (!['beer', 'red_wine', 'lemon_juice'].includes(f.key)) assert.ok(Math.abs(fromMacros - f.kcal) < Math.max(0.12 * f.kcal, 8), `${f.key}: ${fromMacros} vs ${f.kcal}`);
  }
  assert.equal(new Set(GENERIC_FOODS.map((f) => f.key)).size, GENERIC_FOODS.length);
});

test('generic foods prefer Spanish, then British, then US sources', () => {
  const { SOURCE_PRIORITY } = require('../.tmp-test/sources/genericFoods');
  assert.deepEqual(SOURCE_PRIORITY, ['bedca', 'cofid', 'usda']);
  const bySource = (s) => GENERIC_FOODS.filter((f) => f.source === s).length;
  assert.ok(bySource('cofid') > bySource('usda'), 'USDA is only the fallback');
});

test('search ignores accents and case, and lists the user foods first', async () => {
  const db = await freshDb();
  seedGenericFoods(db, 'es');
  createFood(db, { name: 'Pollo al curry de mamá', state: 'cooked', kcal: 150, protein: 20, carbs: 5, fat: 5 });
  assert.deepEqual(searchFoods(db, 'platano').map((f) => f.name), ['Plátano']);
  const pollo = searchFoods(db, 'POLLO').map((f) => f.name);
  assert.equal(pollo[0], 'Pollo al curry de mamá');
  assert.ok(pollo.includes('Pechuga de pollo'));
  assert.deepEqual(searchFoods(db, 'pechuga plancha').map((f) => f.name), ['Pechuga de pollo a la plancha']);
  assert.throws(() => createFood(db, { name: '  ', state: 'raw', kcal: 1, protein: 0, carbs: 0, fat: 0 }));
  assert.throws(() => createFood(db, { name: 'x', state: 'raw', kcal: 1, protein: 60, carbs: 60, fat: 0 }));
});

test('logging a food copies its nutrients and feeds the recent list', async () => {
  const db = await freshDb();
  seedGenericFoods(db, 'es');
  const rice = byKey(db, 'rice_white_raw');
  const egg = byKey(db, 'egg_raw');
  logFood(db, { date: '2026-12-15', meal: 'lunch', foodId: rice.id, grams: 80 });
  logFood(db, { date: '2026-12-15', meal: 'dinner', foodId: egg.id, grams: 120 });
  logFood(db, { date: '2026-12-14', meal: 'lunch', foodId: rice.id, grams: 100 });
  const day = entriesForDate(db, '2026-12-15');
  assert.equal(day.length, 2);
  assert.ok(Math.abs(day[0].kcal - 347 * 0.8) < 1e-9);
  const total = totalOf(day);
  assert.ok(Math.abs(total.protein - (6.7 * 0.8 + 12.6 * 1.2)) < 1e-9);
  assert.deepEqual(recentFoods(db).map((f) => f.genericKey), ['rice_white_raw', 'egg_raw']);
  assert.deepEqual(proteinByDay(db, '2026-12-14', '2026-12-14'), [{ date: '2026-12-14', protein: 6.7 }]);
  assert.equal(proteinByDay(db, '2026-12-14', '2026-12-15').length, 2);
  deleteEntry(db, day[0].id);
  assert.equal(entriesForDate(db, '2026-12-15').length, 1);
});

test('a batch adds up raw ingredients, and portions eat into what is left', async () => {
  const db = await freshDb();
  seedGenericFoods(db, 'es');
  const chicken = byKey(db, 'chicken_breast_raw');
  const rice = byKey(db, 'rice_white_raw');
  const oil = byKey(db, 'olive_oil');
  const id = createBatch(db, {
    name: 'Pollo con arroz',
    cookedGrams: 2000,
    portions: 5,
    cookedOn: '2026-12-14',
    ingredients: [
      { foodId: chicken.id, rawGrams: 1000 },
      { foodId: rice.id, rawGrams: 500 },
      { foodId: oil.id, rawGrams: 20 },
    ],
  });
  const batch = getBatch(db, id);
  assert.ok(Math.abs(batch.kcal - (1060 + 1735 + 179.8)) < 1e-9);
  assert.equal(batch.ingredients.length, 3);
  assert.equal(batch.leftPortions, 5);

  logBatchPortion(db, { date: '2026-12-15', meal: 'lunch', batchId: id, grams: 400 });
  const [entry] = entriesForDate(db, '2026-12-15');
  assert.ok(Math.abs(entry.kcal - batch.kcal / 5) < 1e-9);
  const [listed] = listActiveBatches(db);
  assert.equal(listed.leftGrams, 1600);
  assert.equal(listed.leftPortions, 4);

  finishBatch(db, id);
  assert.equal(listActiveBatches(db).length, 0);
  assert.equal(entriesForDate(db, '2026-12-15').length, 1, 'finishing a batch keeps what was eaten');
});

test('a batch is refused without ingredients, weight or a whole number of containers', async () => {
  const db = await freshDb();
  seedGenericFoods(db, 'es');
  const rice = byKey(db, 'rice_white_raw');
  const ok = { name: 'Arroz', cookedGrams: 1000, cookedOn: '2026-12-15', ingredients: [{ foodId: rice.id, rawGrams: 300 }] };
  assert.throws(() => createBatch(db, { ...ok, ingredients: [] }));
  assert.throws(() => createBatch(db, { ...ok, cookedGrams: 0 }));
  assert.throws(() => createBatch(db, { ...ok, portions: 2.5 }));
  assert.throws(() => createBatch(db, { ...ok, ingredients: [{ foodId: 9999, rawGrams: 10 }] }));
  assert.equal(listActiveBatches(db).length, 0, 'a refused batch leaves nothing behind');
});

test('targets wait for a complete profile and a weigh-in, then use the trend weight', async () => {
  const { currentTargets } = require('../.tmp-test/repositories/targets');
  const db = await freshDb();
  assert.equal(currentTargets(db, '2026-12-15'), null);
  saveProfile(db, { sex: 'male', birthDate: '1996-06-15', heightCm: 178, activity: 'moderate', phase: 'maintain', ratePctPerWeek: 0 });
  assert.equal(currentTargets(db, '2026-12-15'), null);
  saveWeighIn(db, '2026-12-14', 80);
  saveWeighIn(db, '2026-12-15', 82);
  saveWeighIn(db, '2026-12-16', 90); // a future weigh-in does not count today
  const current = currentTargets(db, '2026-12-15');
  assert.ok(Math.abs(current.trendKg - 80.2) < 1e-9);
  assert.equal(current.targets.protein, Math.round(1.8 * 80.2));
});

test('after 3 weeks of logs and weigh-ins, targets use the measured maintenance', async () => {
  const { currentTargets } = require('../.tmp-test/repositories/targets');
  const { addDays } = require('../.tmp-test/domain/common/dates');
  const { kcalByDay } = require('../.tmp-test/repositories/log');
  const db = await freshDb();
  seedGenericFoods(db, 'es');
  const oil = byKey(db, 'olive_oil');
  saveProfile(db, { sex: 'male', birthDate: '1996-06-15', heightCm: 178, activity: 'moderate', phase: 'maintain', ratePctPerWeek: 0 });
  // 2026-11-02 is a Monday: 3 weeks of the same intake and a stable weight, measured on 2026-11-23.
  for (let i = 0; i < 21; i++) {
    const date = addDays('2026-11-02', i);
    saveWeighIn(db, date, 80);
    logFood(db, { date, meal: 'lunch', foodId: oil.id, grams: 300 });
  }
  const perDay = kcalByDay(db, '2026-11-02', '2026-11-02')[0].kcal;
  const before = currentTargets(db, '2026-11-22');
  assert.equal(before.targets.maintenanceSource, 'formula');
  assert.equal(before.adaptive.recent.missingDays, 0);
  const after = currentTargets(db, '2026-11-23');
  assert.equal(after.targets.maintenanceSource, 'data');
  const step = Math.max(-150, Math.min(150, perDay - before.adaptive.kcal));
  assert.equal(after.targets.maintenance, Math.round((before.adaptive.kcal + step) / 10) * 10);
});

test('a day marked as incomplete can be counted again', async () => {
  const { setDayIncomplete, isDayIncomplete, listIncompleteDays } = require('../.tmp-test/repositories/incompleteDays');
  const db = await freshDb();
  setDayIncomplete(db, '2026-12-14', true);
  setDayIncomplete(db, '2026-12-14', true); // twice is still once
  setDayIncomplete(db, '2026-12-16', true);
  assert.equal(isDayIncomplete(db, '2026-12-14'), true);
  assert.deepEqual(listIncompleteDays(db), ['2026-12-14', '2026-12-16']);
  assert.deepEqual(listIncompleteDays(db, '2026-12-15', '2026-12-31'), ['2026-12-16']);
  setDayIncomplete(db, '2026-12-14', false);
  assert.equal(isDayIncomplete(db, '2026-12-14'), false);
});

test('a scanned food keeps its pack weight, also when scanned again without one', async () => {
  const db = await freshDb();
  const food = { name: 'Chicken breast fillets', state: 'raw', kcal: 106, protein: 24, carbs: 0, fat: 1.1, barcode: '5000000000017' };
  const id = createFood(db, { ...food, packGrams: 650 });
  assert.equal(getFood(db, id).packGrams, 650);
  // Scanned again, OFF without a quantity: the weight saved stays.
  assert.equal(createFood(db, { ...food, kcal: 110 }), id);
  assert.equal(getFood(db, id).packGrams, 650);
  assert.equal(getFood(db, id).kcal, 110);
  setFoodPackGrams(db, id, 1000);
  assert.equal(getFood(db, id).packGrams, 1000);
  const own = createFood(db, { name: 'Pan casero', state: 'ready', kcal: 250, protein: 9, carbs: 48, fat: 2 });
  assert.equal(getFood(db, own).packGrams, null);
  assert.throws(() => setFoodPackGrams(db, own, 0));
  assert.throws(() => createFood(db, { ...food, barcode: null, packGrams: -1 }));
});
