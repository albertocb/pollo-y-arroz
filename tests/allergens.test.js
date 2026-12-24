const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { alerts, ALLERGENS, check, FACT_SOURCES, PRESENCES } = require('../.tmp-test/domain/allergens/allergens');
const { GENERIC_ALLERGENS } = require('../.tmp-test/domain/allergens/generic');
const repo = require('../.tmp-test/repositories/allergens');
const { createFood, getGenericFood, seedGenericFoods } = require('../.tmp-test/repositories/foods');
const { createBatch } = require('../.tmp-test/repositories/batches');
const { getProfile, saveProfile } = require('../.tmp-test/repositories/profile');
const { dumpTables, restoreTables } = require('../.tmp-test/repositories/backup');
const { GENERIC_FOODS } = require('../.tmp-test/sources/genericFoods');
const { parseProduct, productUrl } = require('../.tmp-test/sources/openFoodFacts');

const DAY = '2026-12-24';
const milk = [{ allergen: 'milk', traces: true }];
const food = (facts = [], generic = null, id = 1) => ({ id, name: `food ${id}`, generic, facts });
const fact = (presence, source = 'label', allergen = 'milk') => ({ allergen, presence, source, checkedOn: DAY });
const status = (foods, user = milk) => check(foods, user)[0].status;

async function freshDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  seedGenericFoods(db, 'es');
  return db;
}
const packed = (db, name, barcode = null) => createFood(db, { name, state: 'ready', kcal: 100, protein: 5, carbs: 5, fat: 5, barcode });

test('missing data is never read as "does not have it"', () => {
  // Every combination of one fact and one kind of generic food.
  const generics = [null, { contains: [], rest: 'unconfirmed' }, { contains: [], rest: 'natural', unconfirmed: ['milk'] }];
  for (const generic of generics) {
    assert.equal(status([food([], generic)]), 'unconfirmed');
    for (const presence of PRESENCES)
      for (const source of FACT_SOURCES)
        for (const allergen of ALLERGENS) {
          const s = status([food([fact(presence, source, allergen)], generic)]);
          const label = allergen === 'milk' && presence === 'not_declared' && source === 'label';
          assert.equal(s === 'not_declared' || s === 'by_nature', label, `${presence} ${source} ${allergen}`);
        }
  }
  assert.equal(status([]), 'unconfirmed');
});

test('a dish takes the worst of its ingredients and names them', () => {
  const natural = { contains: [], rest: 'natural' };
  const rice = food([], natural, 1);
  const stock = food([], null, 2);
  const sauce = food([fact('may_contain', 'off')], null, 3);
  const cheese = food([], { contains: ['milk'], rest: 'natural' }, 4);
  assert.equal(status([rice]), 'by_nature');
  assert.equal(status([rice, stock]), 'unconfirmed');
  assert.equal(status([rice, stock, sauce]), 'may_contain');
  const [found] = check([rice, stock, sauce, cheese], milk);
  assert.equal(found.status, 'contains');
  assert.deepEqual(found.foods, [{ id: 4, name: 'food 4' }]);
});

test('turning traces off quiets them without hiding what is unknown', () => {
  const quiet = [{ allergen: 'milk', traces: false }];
  const traces = food([fact('may_contain')], null, 1);
  assert.equal(status([traces], quiet), 'traces_off');
  assert.equal(alerts(check([traces], quiet)).length, 0);
  assert.equal(alerts(check([traces], milk)).length, 1);
  assert.equal(status([traces, food([], null, 2)], quiet), 'unconfirmed');
});

test('a label does not undo what a food is made of', () => {
  assert.equal(status([food([fact('not_declared')], { contains: ['milk'], rest: 'natural' })]), 'contains');
});

test('without allergies there is nothing to say', () => assert.deepEqual(check([food()], []), []));

test('every bundled food has its allergens, and only those', () => {
  assert.deepEqual(Object.keys(GENERIC_ALLERGENS).sort(), GENERIC_FOODS.map((f) => f.key).sort());
  assert.ok(GENERIC_ALLERGENS.cod_raw.contains.includes('fish'));
  assert.ok(GENERIC_ALLERGENS.oats.contains.includes('gluten'));
});

test('Open Food Facts is asked for allergens, and gives only warnings', () => {
  assert.match(productUrl('1'), /allergens_tags,traces_tags/);
  const parse = (product) => parseProduct('1', { status: 1, product }).allergens;
  assert.deepEqual(parse({}), { contains: [], mayContain: [] });
  assert.deepEqual(parse({ allergens_tags: ['en:none'], traces_tags: 'en:milk' }), { contains: [], mayContain: [] });
  assert.deepEqual(parse({ allergens_tags: ['en:sesame-seeds', 'en:kiwi', 'toString', 3], traces_tags: ['en:sulphur-dioxide-and-sulphites'] }), { contains: ['sesame'], mayContain: ['sulphites'] });
});

test('not saying is kept apart from having none, and the profile is not touched', async () => {
  const db = await freshDb();
  assert.deepEqual(repo.getUserAllergies(db), { declared: false, allergens: [] });
  saveProfile(db, { sex: 'male', heightCm: 180 });
  assert.equal(repo.getUserAllergies(db).declared, false);
  repo.saveUserAllergies(db, [], DAY);
  assert.deepEqual(repo.getUserAllergies(db), { declared: true, allergens: [] });
  assert.equal(getProfile(db).heightCm, 180);
  repo.saveUserAllergies(db, [{ allergen: 'nuts', traces: false }, { allergen: 'milk', traces: true }], DAY);
  saveProfile(db, { heightCm: 181 });
  assert.deepEqual(repo.getUserAllergies(db), { declared: true, allergens: [{ allergen: 'milk', traces: true }, { allergen: 'nuts', traces: false }] });
});

test('the label the user read stays above Open Food Facts', async () => {
  const db = await freshDb();
  repo.saveUserAllergies(db, milk, DAY);
  const id = packed(db, 'Pesto', '8076809513753');
  const now = () => repo.checkFoods(db, [id])[0];
  assert.equal(now().status, 'unconfirmed');
  repo.saveOffAllergens(db, id, { contains: [], mayContain: ['milk'] }, DAY);
  assert.equal(now().status, 'may_contain');
  repo.saveOffAllergens(db, id, { contains: ['milk'], mayContain: ['milk'] }, DAY);
  assert.equal(now().status, 'contains');
  repo.saveLabel(db, id, { soybeans: 'contains' }, DAY);
  assert.deepEqual(now(), { allergen: 'milk', status: 'not_declared', foods: [{ id, name: 'Pesto' }], checkedOn: DAY });
  repo.saveOffAllergens(db, id, { contains: ['milk'], mayContain: [] }, DAY);
  assert.equal(now().status, 'not_declared');
});

test('a batch and a meal are checked through their ingredients', async () => {
  const db = await freshDb();
  repo.saveUserAllergies(db, milk, DAY);
  const rice = getGenericFood(db, 'rice_white_raw').id;
  const butter = getGenericFood(db, 'butter').id;
  const batchId = createBatch(db, { name: 'Arroz', cookedGrams: 500, cookedOn: DAY, ingredients: [{ foodId: rice, rawGrams: 200 }, { foodId: butter, rawGrams: 10 }] });
  assert.equal(repo.checkFoods(db, [rice])[0].status, 'by_nature');
  assert.equal(repo.checkFoods(db, repo.foodIdsOf(db, [{ foodId: rice }, { batchId }]))[0].status, 'contains');
  assert.equal(repo.checkEach(db, [rice, butter]).get(butter)[0].status, 'contains');
  assert.equal(repo.checkFoods(db, [99999])[0].status, 'unconfirmed');
});

test('an old copy restores as "never said", and keeps what bundled foods have', async () => {
  const db = await freshDb();
  repo.saveUserAllergies(db, milk, DAY);
  const tables = dumpTables(db);
  delete tables.user_allergens;
  delete tables.food_allergens;
  for (const row of tables.profile) delete row.allergies_declared_on;
  restoreTables(db, tables);
  assert.equal(repo.getUserAllergies(db).declared, false);
  repo.saveUserAllergies(db, milk, DAY);
  assert.equal(repo.checkFoods(db, [getGenericFood(db, 'butter').id])[0].status, 'contains');
});
