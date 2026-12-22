const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { createFood } = require('../.tmp-test/repositories/foods');
const { setDayIncomplete } = require('../.tmp-test/repositories/incompleteDays');
const { drinkWater, saveIntakeItem, takeItem } = require('../.tmp-test/repositories/intakes');
const { logFood } = require('../.tmp-test/repositories/log');
const { dailyIntakeRows } = require('../.tmp-test/repositories/sharing');
const contract = require('shared-health-contract/contract/contract.json');

const TODAY = '2026-12-21';

test('EarnBurn gets the totals of each day, with no times or names', async () => {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  assert.deepEqual(dailyIntakeRows(db, TODAY), []);

  const foodId = createFood(db, { name: 'Arroz', state: 'raw', kcal: 350, protein: 7, carbs: 78, fat: 1, fiber: 1 });
  const creatine = saveIntakeItem(db, { name: 'Creatina', kind: 'creatine', creatineG: 5 });
  for (const date of ['2026-11-22', '2026-11-23', '2026-12-19', '2026-12-20', TODAY]) logFood(db, { date, meal: 'lunch', foodId, grams: 100 });
  setDayIncomplete(db, '2026-12-19', true);
  drinkWater(db, 'Agua', 250, { date: '2026-12-18', time: '09:00' });
  takeItem(db, creatine, { date: TODAY });
  takeItem(db, creatine, { date: TODAY });

  const rows = dailyIntakeRows(db, TODAY);
  // 28 days back, today included; older days stay in the app.
  assert.deepEqual(rows.map((r) => [r.date, r.kcal, r.is_complete]), [
    ['2026-11-23', 350, true],
    ['2026-12-18', 0, false],
    ['2026-12-19', 350, false],
    ['2026-12-20', 350, true],
    [TODAY, 350, false],
  ]);
  assert.equal(rows[1].water_ml, 250);
  assert.equal(rows[4].creatine_g, 10);
  assert.equal(rows[4].water_ml, null);
  // Exactly the columns of the contract.
  assert.deepEqual(Object.keys(rows[0]).sort(), Object.keys(contract.datasets.daily_intake.columns).sort());
  assert.ok(!JSON.stringify(rows).match(/Creatina|Arroz|09:00/));
});
