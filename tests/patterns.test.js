const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const P = require('../.tmp-test/domain/patterns/patterns');
const R = require('../.tmp-test/repositories/patterns');
const { seedGenericFoods } = require('../.tmp-test/repositories/foods');
const { createBatch, finishBatch } = require('../.tmp-test/repositories/batches');
const { createRecipe } = require('../.tmp-test/repositories/recipes');
const { logFood, logBatchPortion, entriesForDate } = require('../.tmp-test/repositories/log');

async function freshDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  seedGenericFoods(db, 'es');
  return db;
}
const byKey = (db, key) => db.select().from(schema.foods).all().find((f) => f.genericKey === key);

// 2026-12-14 is a Monday.
test('Monday to Friday is one pattern, Saturday and Sunday the other', () => {
  assert.deepEqual(['2026-12-14', '2026-12-18', '2026-12-19', '2026-12-20'].map(P.dayKind), ['weekday', 'weekday', 'weekend', 'weekend']);
  assert.deepEqual(P.weekOf('2026-12-17'), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
  assert.equal(P.weekOf('2026-12-20')[0], '2026-12-14');
  assert.equal(P.weekOf('2026-12-14')[0], '2026-12-14');
});

test('times are read the way people type them', () => {
  assert.equal(P.parseTime('16:30'), '16:30');
  assert.equal(P.parseTime('8.05'), '08:05');
  assert.equal(P.parseTime('18,30'), '18:30');
  assert.equal(P.parseTime('2230'), '22:30');
  assert.equal(P.parseTime('22h30'), '22:30');
  assert.equal(P.parseTime('24:00'), null);
  assert.equal(P.parseTime('9'), null);
});

test('slots keep the order of the day, so a late lunch comes after the shake', () => {
  const slots = P.withDefaults({ snack: { meal: 'snack', time: '12:30', label: 'Batido', enabled: true }, lunch: { meal: 'lunch', time: '16:30', label: null, enabled: true } });
  assert.deepEqual(slots.map((s) => s.meal), ['breakfast', 'snack', 'lunch', 'dinner']);
});

test('a slot state never assumes a meal was eaten', () => {
  assert.equal(P.slotState({ inPattern: true, logged: false, skipped: false }), 'pending');
  assert.equal(P.slotState({ inPattern: true, logged: true, skipped: false }), 'logged');
  assert.equal(P.slotState({ inPattern: false, logged: true, skipped: false }), 'extra');
  assert.equal(P.slotState({ inPattern: true, logged: false, skipped: true }), 'skipped');
  assert.equal(P.slotState({ inPattern: false, logged: false, skipped: false }), 'none');
});

test('reminders come after each empty slot, only in the future and only on its kind of day', () => {
  const slot = (meal, time) => ({ meal, time, label: null, enabled: true });
  const plan = P.reminderPlan({
    now: new Date(2026, 11, 18, 17, 0), // Friday 17:00
    today: '2026-12-18',
    slots: { weekday: [slot('lunch', '16:30'), slot('dinner', '22:30')], weekend: [slot('breakfast', '10:00')] },
    done: new Set(['2026-12-19|breakfast']),
    days: 3,
  });
  // Friday's lunch reminder (17:00) is not after now; Saturday breakfast is done.
  assert.deepEqual(plan.map((r) => `${r.date} ${r.meal}`), ['2026-12-18 dinner', '2026-12-20 breakfast']);
  assert.equal(plan[0].at.getHours(), 23);
  assert.equal(plan[0].at.getMinutes(), 0);
});

test('a finished batch is replaced by the newest batch of the same recipe', () => {
  const active = [
    { id: 9, recipeId: 2, leftGrams: 800 },
    { id: 7, recipeId: 2, leftGrams: 0 },
    { id: 5, recipeId: 3, leftGrams: 300 },
  ];
  assert.deepEqual(P.resolveSource({ foodId: 4, batchId: null, recipeId: null }, active), { foodId: 4 });
  assert.deepEqual(P.resolveSource({ foodId: null, batchId: 5, recipeId: 3 }, active), { batchId: 5 });
  assert.deepEqual(P.resolveSource({ foodId: null, batchId: 7, recipeId: 2 }, active), { batchId: 9 });
  assert.equal(P.resolveSource({ foodId: null, batchId: 1, recipeId: null }, active), null);
  assert.equal(P.resolveSource({ foodId: null, batchId: 1, recipeId: 8 }, active), null);
});

test('a logged day becomes the pattern, and suggesting it logs nothing', async () => {
  const db = await freshDb();
  const oats = byKey(db, 'oats');
  const egg = byKey(db, 'egg_raw');
  logFood(db, { date: '2026-12-14', meal: 'breakfast', foodId: oats.id, grams: 80 });
  logFood(db, { date: '2026-12-14', meal: 'breakfast', foodId: egg.id, grams: 120 });
  R.saveDayAsPattern(db, '2026-12-14', undefined, '2026-12-14');

  const weekday = R.getPattern(db, 'weekday');
  const breakfast = weekday.find((s) => s.meal === 'breakfast');
  assert.deepEqual(breakfast.items.map((i) => [i.name, i.grams]), [[oats.name, 80], [egg.name, 120]]);
  assert.equal(weekday.filter(R.inPattern).length, 1);
  assert.equal(R.getPattern(db, 'weekend').filter(R.inPattern).length, 0);

  const lines = R.suggestMeal(db, '2026-12-15', 'breakfast');
  assert.equal(lines.length, 2);
  assert.equal(entriesForDate(db, '2026-12-15').length, 0, 'a suggestion is never logged by itself');
  assert.equal(R.suggestMeal(db, '2026-12-19', 'breakfast').length, 0, 'Saturday has its own pattern');

  R.confirmMeal(db, '2026-12-15', 'breakfast', [{ source: lines[0].source, grams: 90 }]);
  const logged = entriesForDate(db, '2026-12-15');
  assert.deepEqual(logged.map((e) => [e.name, e.grams]), [[oats.name, 90]]);
  assert.throws(() => R.confirmMeal(db, '2026-12-15', 'breakfast', []));
  assert.throws(() => R.confirmMeal(db, '2026-12-15', 'breakfast', [{ source: lines[0].source, grams: 0 }]));
  assert.equal(entriesForDate(db, '2026-12-15').length, 1, 'a refused meal logs nothing');
});

test('the week shows pending, logged, skipped and meals out of the pattern', async () => {
  const db = await freshDb();
  const banana = byKey(db, 'banana');
  logFood(db, { date: '2026-12-14', meal: 'snack', foodId: banana.id, grams: 120 });
  R.saveMealAsPattern(db, '2026-12-14', 'snack', undefined, '2026-12-14');
  R.setSkipped(db, '2026-12-15', 'snack', true);
  logFood(db, { date: '2026-12-16', meal: 'dinner', foodId: banana.id, grams: 100 });

  const week = R.weekStates(db, '2026-12-17');
  assert.equal(week.days[0], '2026-12-14');
  const snack = week.rows.find((r) => r.meal === 'snack').states;
  assert.deepEqual(snack, ['logged', 'skipped', 'pending', 'pending', 'none', 'none', 'none'], 'days to come are not pending yet');
  assert.equal(week.rows.find((r) => r.meal === 'dinner').states[2], 'extra');
  assert.equal(week.rows.find((r) => r.meal === 'breakfast'), undefined, 'empty rows are left out');

  const { slots, done } = R.reminderInputs(db, '2026-12-15', 3);
  assert.deepEqual(slots.weekday.map((s) => s.meal), ['snack']);
  assert.ok(done.has('2026-12-15|snack'));
  // Confirming clears the skip mark.
  R.confirmMeal(db, '2026-12-15', 'snack', [{ source: { foodId: banana.id }, grams: 100 }]);
  assert.equal(db.select().from(schema.skippedSlots).all().length, 0);
});

test('a batch in the pattern moves on to the next batch of its recipe', async () => {
  const db = await freshDb();
  const rice = byKey(db, 'rice_white_raw');
  const recipeId = createRecipe(db, { name: 'Pollo con arroz', ingredients: [{ foodId: rice.id, rawGrams: 500 }] });
  const first = createBatch(db, { name: 'Pollo con arroz', cookedGrams: 1500, cookedOn: '2026-12-13', recipeId, ingredients: [{ foodId: rice.id, rawGrams: 500 }] });
  logBatchPortion(db, { date: '2026-12-14', meal: 'lunch', batchId: first, grams: 400 });
  R.saveMealAsPattern(db, '2026-12-14', 'lunch', undefined, '2026-12-14');
  assert.deepEqual(R.suggestMeal(db, '2026-12-15', 'lunch')[0].source, { batchId: first });

  finishBatch(db, first);
  const line = R.suggestMeal(db, '2026-12-15', 'lunch')[0];
  assert.equal(line.source, null, 'no batch of that recipe is left');
  const second = createBatch(db, { name: 'Pollo con arroz', cookedGrams: 1400, cookedOn: '2026-12-15', recipeId, ingredients: [{ foodId: rice.id, rawGrams: 450 }] });
  assert.deepEqual(R.suggestMeal(db, '2026-12-15', 'lunch')[0].source, { batchId: second });
});

test('slot times and names are saved; bad times are refused', async () => {
  const db = await freshDb();
  R.saveSlot(db, 'weekday', { meal: 'snack', time: '12.30', label: ' Batido post-entreno ', enabled: true });
  R.saveSlot(db, 'weekday', { meal: 'snack', time: '13:00', label: 'Batido post-entreno', enabled: false });
  const snack = R.getPattern(db, 'weekday').find((s) => s.meal === 'snack');
  const banana = byKey(db, 'banana');
  logFood(db, { date: '2026-12-16', meal: 'snack', foodId: banana.id, grams: 100 });
  assert.equal(R.weekStates(db, '2026-12-19').rows.find((r) => r.meal === 'snack').label, 'Batido post-entreno', 'the week uses the slot name, also on a weekend');
  assert.deepEqual([snack.time, snack.label, snack.enabled], ['13:00', 'Batido post-entreno', false]);
  assert.throws(() => R.saveSlot(db, 'weekday', { meal: 'lunch', time: '25:00', label: null, enabled: true }));
});

test('open meals of past days are listed newest first, never before the pattern existed', async () => {
  const db = await freshDb();
  const banana = byKey(db, 'banana');
  const oats = byKey(db, 'oats');
  // Saved on Tuesday the 15th from Monday's log: Monday does not count as missing.
  logFood(db, { date: '2026-12-14', meal: 'breakfast', foodId: oats.id, grams: 80 });
  logFood(db, { date: '2026-12-14', meal: 'snack', foodId: banana.id, grams: 120 });
  R.saveDayAsPattern(db, '2026-12-14', undefined, '2026-12-15');
  logFood(db, { date: '2026-12-15', meal: 'breakfast', foodId: oats.id, grams: 80 });
  R.setSkipped(db, '2026-12-15', 'snack', true);
  logFood(db, { date: '2026-12-16', meal: 'breakfast', foodId: oats.id, grams: 80 });

  assert.deepEqual(R.unclosedMeals(db, '2026-12-18'), [{ date: '2026-12-17', meals: ['breakfast', 'snack'] }, { date: '2026-12-16', meals: ['snack'] }]);
  // Today is not "open" yet, and the week shows Monday as before the pattern.
  assert.deepEqual(R.unclosedMeals(db, '2026-12-16'), []);
  const week = R.weekStates(db, '2026-12-16');
  assert.deepEqual(week.rows.find((r) => r.meal === 'snack').states.slice(0, 3), ['extra', 'skipped', 'pending']);
  R.confirmMeal(db, '2026-12-16', 'snack', [{ source: { foodId: banana.id }, grams: 100 }]);
  assert.deepEqual(R.unclosedMeals(db, '2026-12-18'), [{ date: '2026-12-17', meals: ['breakfast', 'snack'] }]);
});

test('open meals are grouped by day', () => {
  assert.deepEqual(P.unclosedDays([{ date: '2026-12-14', meal: 'lunch' }, { date: '2026-12-16', meal: 'dinner' }, { date: '2026-12-14', meal: 'dinner' }]), [
    { date: '2026-12-16', meals: ['dinner'] },
    { date: '2026-12-14', meals: ['lunch', 'dinner'] },
  ]);
});
