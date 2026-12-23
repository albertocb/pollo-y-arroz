const assert = require('node:assert/strict');
const { test } = require('node:test');
const { installAppMocks, migrate } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const { openDatabaseSync } = require('expo-sqlite');
const { splitWeek, parseWeekdays } = require('../.tmp-test/domain/targets/trainingSplit');
const { computeTargets, dayFloor, withDayKcal } = require('../.tmp-test/domain/targets/targets');
const { addDays } = require('../.tmp-test/domain/common/dates');
const { saveProfile, getProfile } = require('../.tmp-test/repositories/profile');
const { saveWeighIn } = require('../.tmp-test/repositories/weighIns');
const { currentTargets } = require('../.tmp-test/repositories/targets');
const { dailyIntakeRows } = require('../.tmp-test/repositories/sharing');
const { getTrainingPlan, setDayTraining, setTrainingSplit, setTrainingWeekdays, weekMarks } = require('../.tmp-test/repositories/training');

const MON = '2026-12-14';
const day = (i) => addDays(MON, i);
const week = (over = {}) => splitWeek({ today: MON, weekdays: [1, 2, 4, 5], marks: [], since: '2026-01-01', kcal: 2500, floor: 1750, ...over });
const kcals = (s) => s.days.map((d) => Math.round(d.kcal));
const sum = (s) => s.days.reduce((a, d) => a + d.kcal, 0);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('the week keeps its average whatever the training days, and does not depend on the day it is read', () => {
  for (let mask = 0; mask < 128; mask++) {
    const weekdays = [1, 2, 3, 4, 5, 6, 7].filter((d) => mask & (1 << (d - 1)));
    const first = kcals(week({ weekdays }));
    for (let i = 0; i < 7; i++) {
      const s = week({ weekdays, today: day(i) });
      near(sum(s), 17500);
      assert.deepEqual(kcals(s), first);
    }
  }
  assert.deepEqual(kcals(week()), [2661, 2661, 2286, 2661, 2661, 2286, 2286]);
});

test('a skipped training keeps the days gone by and shares what is left', () => {
  const marks = [{ date: day(4), setOn: day(4), training: false }];
  const s = week({ today: day(4), marks });
  assert.deepEqual(kcals(s), [2661, 2661, 2286, 2661, 2411, 2411, 2411]);
  assert.equal(s.flat, 'same_kind');
  near(sum(s), 17500);
});

test('marking and unmarking a day does not rewrite the targets of the days in between', () => {
  const marks = [
    { date: day(4), setOn: day(1), training: false },
    { date: day(4), setOn: day(3), training: true },
  ];
  const tuesday = week({ today: day(1), marks }).today.kcal;
  const s = week({ today: day(5), marks });
  near(s.days[1].kcal, tuesday);
  assert.equal(s.days[4].training, true);
  near(sum(s), 17500);
});

test('on the last day a change moves nothing', () => {
  const s = week({ today: day(6), marks: [{ date: day(6), setOn: day(6), training: true }] });
  assert.equal(s.flat, 'last_day');
  near(s.today.kcal, week().days[6].kcal);
});

test('no day goes below the floor, for any plan and any change, and the average holds', () => {
  for (const kcal of [1750, 1800, 1900, 2100, 2500]) {
    for (let mask = 0; mask < 128; mask++) {
      const weekdays = [1, 2, 3, 4, 5, 6, 7].filter((d) => mask & (1 << (d - 1)));
      for (let on = 0; on < 7; on++) {
        for (const training of [true, false]) {
          const s = week({ kcal, weekdays, today: day(6), marks: [{ date: day(on), setOn: day(on), training }] });
          near(sum(s), kcal * 7);
          for (const d of s.days) assert.ok(d.kcal >= 1750 - 1e-6, `${kcal} ${weekdays} ${d.kcal}`);
        }
      }
    }
  }
  assert.equal(week({ kcal: 1750 }).flat, 'floor');
});

test('turned on midweek, the days before had the plain target', () => {
  const s = week({ today: day(3), since: day(2) });
  assert.deepEqual(kcals(s).slice(0, 2), [2500, 2500]);
  assert.deepEqual(s.days.map((d) => d.training), [null, null, false, true, true, false, false]);
  near(sum(s), 17500);
});

test('only the carbs of the day change', () => {
  const base = computeTargets({ sex: 'male', birthDate: '1996-06-15', heightCm: 178, activity: 'moderate', phase: 'maintain', ratePctPerWeek: 0, kg: 80, today: MON });
  const more = withDayKcal(base, base.kcal + 160);
  assert.equal(more.carbs, base.carbs + 40);
  for (const k of ['protein', 'fat', 'fiber', 'maintenance']) assert.equal(more[k], base[k]);
  assert.deepEqual(withDayKcal(base, base.kcal).carbs, base.carbs);
  assert.ok(dayFloor(base) >= base.resting);
});

test('reads saved weekdays whatever their order', () => {
  assert.deepEqual(parseWeekdays('5142x9'), [1, 2, 4, 5]);
  assert.deepEqual(parseWeekdays(null), []);
});

async function ready() {
  const db = drizzle(openDatabaseSync());
  await migrate(db);
  saveProfile(db, { sex: 'male', birthDate: '1996-06-15', heightCm: 178, activity: 'moderate', phase: 'maintain', ratePctPerWeek: 0 });
  saveWeighIn(db, '2026-12-01', 80);
  return db;
}

test('off by default; on, today gets the target of its kind and EarnBurn sees it', async () => {
  const db = await ready();
  const plain = currentTargets(db, MON);
  assert.equal(plain.split, null);
  setTrainingSplit(db, true, MON);
  assert.equal(currentTargets(db, MON).targets.kcal, plain.targets.kcal, 'no days picked yet');
  setTrainingWeekdays(db, [5, 1, 2, 4], MON);
  assert.deepEqual(getTrainingPlan(db), { since: MON, weekdays: [1, 2, 4, 5] });
  const training = currentTargets(db, MON).targets;
  const rest = currentTargets(db, day(2)).targets;
  assert.ok(training.kcal > plain.targets.kcal && rest.kcal < plain.targets.kcal);
  assert.equal(training.protein, rest.protein);
  db.$client.raw.exec(`INSERT INTO log_entries (date, meal, name, grams, kcal, protein, carbs, fat, fiber) VALUES ('${MON}', 'lunch', 'x', 1, 1, 1, 1, 1, 1)`);
  assert.equal(dailyIntakeRows(db, MON)[0].kcal_target, training.kcal);
  setTrainingSplit(db, false, day(1));
  assert.equal(currentTargets(db, day(1)).split, null);
  assert.equal(getProfile(db).phase, 'maintain');
});

test('changing the usual days midweek leaves the days gone by as they were', async () => {
  const db = await ready();
  setTrainingWeekdays(db, [1, 2, 4, 5], MON);
  setTrainingSplit(db, true, MON);
  const before = currentTargets(db, day(3)).split;
  setTrainingWeekdays(db, [3, 6], day(3));
  const after = currentTargets(db, day(3)).split;
  assert.deepEqual(after.days.slice(0, 3), before.days.slice(0, 3));
  assert.deepEqual(after.days.map((d) => d.training), [true, true, false, false, false, true, false]);
  assert.deepEqual(currentTargets(db, day(7)).split.days.map((d) => d.training), [false, false, true, false, false, true, false]);
  setTrainingWeekdays(db, [7], day(3)); // twice on the same day
  assert.deepEqual(currentTargets(db, day(3)).split.days.map((d) => d.training), [true, true, false, false, false, false, true]);
});

test('only today and the days left of the week can be marked', async () => {
  const db = await ready();
  setTrainingSplit(db, true, MON);
  assert.throws(() => setDayTraining(db, MON, true, day(1)));
  assert.throws(() => setDayTraining(db, day(7), true, day(1)));
  setDayTraining(db, day(3), true, day(1));
  setDayTraining(db, day(3), true, day(1));
  assert.equal(weekMarks(db, MON).length, 1);
  setDayTraining(db, day(3), false, day(1));
  assert.equal(currentTargets(db, day(1)).split.days[3].training, false);
});
