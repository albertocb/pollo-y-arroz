const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { caffeineLevel, caffeineLimit, isDone, iuToUg, sumAmounts, waterTarget, NO_AMOUNTS } = require('../.tmp-test/domain/intake/intake');
const { createFood } = require('../.tmp-test/repositories/foods');
const { deleteEntry, entriesForDate, logFood, proteinByDay, totalOf } = require('../.tmp-test/repositories/log');
const { confirmMeal, doneSlots, saveMealAsPattern, suggestMeal, unclosedMeals, weekStates } = require('../.tmp-test/repositories/patterns');
const { getProfile, saveProfile } = require('../.tmp-test/repositories/profile');
const { archiveIntakeItem, deleteIntake, drinkWater, getIntake, intakeDay, intakesForDate, isFromIntake, listIntakeItems, saveIntakeGoals, saveIntakeItem, takeItem, updateIntake } = require('../.tmp-test/repositories/intakes');

const DAY = '2026-12-21'; // a Monday

async function freshDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  return db;
}

const whey = (db) => createFood(db, { name: 'Proteína de suero', state: 'ready', kcal: 400, protein: 80, carbs: 8, fat: 6, fiber: 0 });
const shake = (db, foodId = whey(db)) => ({ foodId, itemId: saveIntakeItem(db, { name: 'Batido', kind: 'protein', foodId, foodGrams: 30 }) });

test('reference values: water by sex, a caffeine limit that only goes down, IU to µg', () => {
  assert.equal(waterTarget('male'), 2000);
  assert.equal(waterTarget('female'), 1600);
  assert.equal(waterTarget('female', 2500), 2500);
  assert.equal(caffeineLimit(null), 400);
  assert.equal(caffeineLimit(200), 200);
  assert.equal(caffeineLimit(900), 400);
  assert.equal(iuToUg(4000), 100);
  assert.deepEqual([319, 320, 400, 401].map((mg) => caffeineLevel(mg, 400)), ['ok', 'near', 'near', 'over']);
  assert.equal(isDone(0.83, 1), true);
  assert.equal(isDone(1, 2), false);
});

test('sums keep "no data" apart from zero', () => {
  assert.deepEqual(sumAmounts([]), NO_AMOUNTS);
  assert.deepEqual(sumAmounts([{ ...NO_AMOUNTS, waterMl: 250, caffeineMg: 107 }, { ...NO_AMOUNTS, waterMl: 500 }]), { ...NO_AMOUNTS, waterMl: 750, caffeineMg: 107 });
});

test('water, coffee and creatine add up without touching the meals', async () => {
  const db = await freshDb();
  const coffee = saveIntakeItem(db, { name: 'Café', kind: 'caffeine', caffeineMg: 107, waterMl: 250 });
  const creatine = saveIntakeItem(db, { name: 'Creatina', kind: 'creatine', creatineG: 5 });
  drinkWater(db, 'Agua', 500, { date: DAY, time: '09:00' });
  takeItem(db, coffee, { date: DAY, time: '08:00' });
  takeItem(db, creatine, { date: DAY, time: null });
  const day = intakeDay(db, DAY);
  assert.equal(day.water.ml, 750);
  assert.deepEqual(day.caffeine, { mg: 107, limit: 400, level: 'ok', bigDose: false });
  assert.deepEqual(day.supplements.map((s) => [s.item.name, s.done]), [['Creatina', true]]);
  assert.deepEqual(intakesForDate(db, DAY).map((i) => i.name), ['Café', 'Agua', 'Creatina']);
  assert.equal(entriesForDate(db, DAY).length, 0);
  assert.equal(proteinByDay(db, DAY, DAY).length, 0);
  assert.equal(doneSlots(db, DAY, DAY).size, 0);
});

test('caffeine is hidden until it is used, and warns about big doses', async () => {
  const db = await freshDb();
  assert.equal(intakeDay(db, DAY).caffeine, null);
  const pre = saveIntakeItem(db, { name: 'Preentreno', kind: 'caffeine', caffeineMg: 210 });
  takeItem(db, pre, { date: DAY }, 2);
  assert.deepEqual(intakeDay(db, DAY).caffeine, { mg: 420, limit: 400, level: 'over', bigDose: true });
});

test('a shake counts as food and as an intake, once, from wherever it is logged', async () => {
  const db = await freshDb();
  const { foodId, itemId } = shake(db);
  takeItem(db, itemId, { date: DAY, time: '18:30' });
  let entries = entriesForDate(db, DAY);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].meal, 'snack');
  assert.equal(Math.round(totalOf(entries).protein), 24);
  assert.equal(intakeDay(db, DAY).supplements[0].done, true);
  // From Add, with another amount: a dose and a half.
  logFood(db, { date: '2026-12-20', meal: 'breakfast', foodId, grams: 45 });
  const [other] = intakesForDate(db, '2026-12-20');
  assert.equal(other.doses, 1.5);
  assert.equal(other.fromButton, false);
  assert.equal(other.time, null);
});

test('deleting either side of a shake deletes both', async () => {
  const db = await freshDb();
  const { itemId } = shake(db);
  takeItem(db, itemId, { date: DAY });
  assert.equal(isFromIntake(db, entriesForDate(db, DAY)[0].id), true);
  deleteEntry(db, entriesForDate(db, DAY)[0].id);
  assert.equal(intakesForDate(db, DAY).length, 0);
  deleteIntake(db, takeItem(db, itemId, { date: DAY }));
  assert.equal(entriesForDate(db, DAY).length, 0);
  assert.equal(intakesForDate(db, DAY).length, 0);
});

test('correcting an intake changes its calories too', async () => {
  const db = await freshDb();
  const { itemId } = shake(db);
  const id = takeItem(db, itemId, { date: DAY, time: '18:30' });
  updateIntake(db, id, { time: '19:00', times: 2 });
  assert.equal(getIntake(db, id).time, '19:00');
  assert.equal(getIntake(db, id).doses, 2);
  const [entry] = entriesForDate(db, DAY);
  assert.equal(entry.grams, 60);
  assert.equal(entry.kcal, 240);
  assert.throws(() => updateIntake(db, id, { time: null, times: 0 }));
});

test('changing or removing an item leaves the past as it was', async () => {
  const db = await freshDb();
  const id = saveIntakeItem(db, { name: 'D3', kind: 'vitamin_d', vitaminDUg: 25 });
  takeItem(db, id, { date: DAY });
  saveIntakeItem(db, { name: 'D3 fuerte', kind: 'vitamin_d', vitaminDUg: 120 }, id);
  assert.equal(intakesForDate(db, DAY)[0].vitaminDUg, 25);
  assert.equal(intakeDay(db, DAY).vitaminDHigh, false);
  takeItem(db, id, { date: DAY });
  assert.equal(intakeDay(db, DAY).vitaminDHigh, true);
  archiveIntakeItem(db, id);
  assert.equal(listIntakeItems(db).length, 0);
  assert.equal(intakesForDate(db, DAY).length, 2);
});

test('a shake with its button does not close the meal of that hour, and is not logged twice', async () => {
  const db = await freshDb();
  const { foodId, itemId } = shake(db);
  const oats = createFood(db, { name: 'Avena', state: 'raw', kcal: 370, protein: 13, carbs: 60, fat: 7 });
  logFood(db, { date: '2026-12-18', meal: 'breakfast', foodId, grams: 30 });
  logFood(db, { date: '2026-12-18', meal: 'breakfast', foodId: oats, grams: 60 });
  saveMealAsPattern(db, '2026-12-18', 'breakfast', 'weekday', '2026-12-18');

  takeItem(db, itemId, { date: DAY, time: '10:00' });
  assert.equal(doneSlots(db, DAY, DAY).has(`${DAY}|breakfast`), false);
  assert.equal(weekStates(db, DAY).rows.find((r) => r.meal === 'breakfast').states[0], 'pending');
  assert.deepEqual(unclosedMeals(db, '2026-12-22').map((d) => d.date), [DAY]);
  // The confirm screen leaves the shake out, already taken.
  assert.deepEqual(suggestMeal(db, DAY, 'breakfast').map((l) => [l.name, l.alreadyTaken]), [['Proteína de suero', true], ['Avena', false]]);
  confirmMeal(db, DAY, 'breakfast', [{ source: { foodId: oats }, grams: 60 }]);
  assert.equal(doneSlots(db, DAY, DAY).has(`${DAY}|breakfast`), true);
  assert.equal(intakesForDate(db, DAY).length, 1);
});

test('a meal of the pattern that is only the shake is closed by its button', async () => {
  const db = await freshDb();
  const { foodId, itemId } = shake(db);
  logFood(db, { date: '2026-12-18', meal: 'snack', foodId, grams: 30 });
  saveMealAsPattern(db, '2026-12-18', 'snack', 'weekday', '2026-12-18');
  takeItem(db, itemId, { date: DAY, time: '21:00' });
  assert.equal(entriesForDate(db, DAY)[0].meal, 'snack');
  assert.equal(doneSlots(db, DAY, DAY).has(`${DAY}|snack`), true);
  // Confirming the meal instead marks the button as done.
  confirmMeal(db, '2026-12-22', 'snack', [{ source: { foodId }, grams: 30 }]);
  assert.equal(intakeDay(db, '2026-12-22').supplements[0].done, true);
});

test('what cannot be right is refused', async () => {
  const db = await freshDb();
  const { foodId } = shake(db);
  assert.throws(() => saveIntakeItem(db, { name: ' ', kind: 'other' }));
  assert.throws(() => saveIntakeItem(db, { name: 'X', kind: 'creatine', creatineG: 0 }));
  assert.throws(() => saveIntakeItem(db, { name: 'Otro batido', kind: 'protein', foodId, foodGrams: 30 }), /already/);
  assert.throws(() => saveIntakeItem(db, { name: 'Sin gramos', kind: 'protein', foodId: createFood(db, { name: 'Y', state: 'ready', kcal: 1, protein: 0, carbs: 0, fat: 0 }) }));
  assert.throws(() => drinkWater(db, 'Agua', 0, { date: DAY }));
});

test('own goals live beside the profile and survive saving it', async () => {
  const db = await freshDb();
  saveIntakeGoals(db, { waterTargetMl: 2500, caffeineLimitMg: 200 });
  saveProfile(db, { sex: 'female', heightCm: 165 });
  assert.equal(getProfile(db).waterTargetMl, 2500);
  assert.equal(intakeDay(db, DAY).water.target, 2500);
  saveIntakeGoals(db, { waterTargetMl: null, caffeineLimitMg: null });
  assert.equal(intakeDay(db, DAY).water.target, 1600);
  assert.equal(getProfile(db).heightCm, 165);
  assert.throws(() => saveIntakeGoals(db, { waterTargetMl: null, caffeineLimitMg: 500 }));
});
