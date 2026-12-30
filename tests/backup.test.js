const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync, readMigrations } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { BackupError, dumpTables, makeBackup, parseBackup, restoreTables, summarize } = require('../.tmp-test/repositories/backup');
const { seedGenericFoods } = require('../.tmp-test/repositories/foods');

const SCHEMA = readMigrations().journal.entries.length - 1;
const problem = (name) => (e) => e instanceof BackupError && e.problem === name;

async function freshDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  seedGenericFoods(db, 'es');
  return { db, raw: client.raw };
}

/** A phone with at least one row in every table. */
async function usedPhone() {
  const phone = await freshDb();
  phone.raw.exec(`
    INSERT INTO profile (id, sex, birth_date, height_cm, phase, rate_pct_per_week) VALUES (1, 'male', '1990-01-02', 180.5, 'cut', -0.5);
    INSERT INTO weigh_ins (date, kg) VALUES ('2026-12-20', 81.3), ('2026-12-21', 81.1);
    INSERT INTO foods (id, name, state, kcal, protein, carbs, fat, fiber_known, source, barcode) VALUES (900, 'Café Kenco «suave»', 'ready', 10, 1, 1, 0, 0, 'user', '0123');
    INSERT INTO recipes (id, name, photo_uri) VALUES (7, 'Pollo con arroz', 'recipe-1.jpg');
    INSERT INTO recipe_stages (id, recipe_id, position, name) VALUES (2, 7, 0, 'Hervir');
    INSERT INTO recipe_ingredients (recipe_id, stage_id, food_id, raw_grams) VALUES (7, 2, 900, 100);
    INSERT INTO batches (id, name, cooked_grams, kcal, protein, carbs, fat, fiber, cooked_on, recipe_id) VALUES (5, 'Tanda', 800, 1200, 225, 0, 26, 0, '2026-12-20', 7);
    INSERT INTO batch_ingredients (batch_id, food_id, raw_grams) VALUES (5, 900, 1000);
    INSERT INTO batch_extras (batch_id, name) VALUES (5, 'sal');
    INSERT INTO log_entries (id, date, meal, batch_id, name, grams, kcal, protein, carbs, fat, fiber) VALUES (40, '2026-12-20', 'lunch', 5, 'Tanda', 200, 300, 56, 0, 6, 0);
    INSERT INTO pattern_slots (kind, meal, time) VALUES ('weekday', 'lunch', '14:00');
    INSERT INTO pattern_items (kind, meal, batch_id, recipe_id, name, grams) VALUES ('weekday', 'lunch', 5, 7, 'Tanda', 200);
    INSERT INTO skipped_slots (date, meal) VALUES ('2026-12-20', 'snack');
    INSERT INTO incomplete_days (date) VALUES ('2026-12-19');
    INSERT INTO day_marks (date, set_on, training) VALUES ('2026-12-21', '2026-12-20', 1);
    INSERT INTO intake_items (id, name, kind, creatine_g) VALUES (3, 'Creatina', 'creatine', 5);
    INSERT INTO intakes (date, item_id, name, creatine_g, log_entry_id) VALUES ('2026-12-21', 3, 'Creatina', 5, 40);
    INSERT INTO shopping_items (food_id, added_at) VALUES (900, '2026-12-21T10:00:00Z');
    INSERT INTO product_links (supermarket_id, code, receipt_name, food_id, use, linked_on) VALUES ('azul', '100001', 'COFFEE 200G', 900, 'eat', '2026-12-21'), ('azul', '', 'GUM', NULL, 'ignore', '2026-12-21');
    INSERT INTO handled_purchases (purchase_id, purchased_on) VALUES ('r1-p1', '2026-12-21');
    INSERT INTO user_allergens (allergen, traces) VALUES ('milk', 0);
    INSERT INTO food_allergens (food_id, allergen, presence, source, checked_on) VALUES (900, 'milk', 'may_contain', 'label', '2026-12-24');`);
  return phone;
}

const backupOf = (tables, extra) => makeBackup({ schema: SCHEMA, createdAt: '2026-12-22T19:10:00.000Z', appVersion: '0.6.0', settings: {}, photos: {}, tables, ...extra });

test('a copy has every table of the database', async () => {
  const { db, raw } = await usedPhone();
  const inDatabase = raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'").all().map((r) => r.name);
  const tables = dumpTables(db);
  assert.deepEqual(Object.keys(tables).sort(), inDatabase.sort());
  for (const [name, rows] of Object.entries(tables)) assert.ok(rows.length > 0, `${name} is empty: add a row to usedPhone()`);
});

test('a copy written to a file and restored on another phone gives back the same data', async () => {
  const tables = dumpTables((await usedPhone()).db);
  const other = await freshDb();
  other.raw.exec("INSERT INTO weigh_ins (date, kg) VALUES ('2020-01-01', 99); INSERT INTO recipes (id, name) VALUES (7, 'Otra');");
  restoreTables(other.db, parseBackup(JSON.stringify(backupOf(tables)), SCHEMA).tables);
  assert.deepEqual(dumpTables(other.db), tables);
  assert.equal(other.raw.prepare('PRAGMA foreign_key_check').all().length, 0);
  // New rows still get ids of their own, and the bundled foods refresh without doubling.
  seedGenericFoods(other.db, 'es');
  assert.equal(dumpTables(other.db).foods.length, tables.foods.length);
  other.raw.exec("INSERT INTO recipes (name) VALUES ('Nueva')");
  assert.equal(other.raw.prepare("SELECT id FROM recipes WHERE name = 'Nueva'").get().id, 8);
});

test('years of diary go in whole', async () => {
  const { db } = await usedPhone();
  const tables = dumpTables(db);
  const entry = tables.log_entries[0];
  tables.log_entries = Array.from({ length: 9001 }, (_, i) => ({ ...entry, id: i + 1 }));
  restoreTables(db, tables);
  assert.equal(dumpTables(db).log_entries.length, 9001);
});

test('a copy that does not fit leaves the phone as it was', async () => {
  const { db } = await usedPhone();
  const before = dumpTables(db);
  const orphan = structuredClone(before);
  orphan.batch_ingredients[0].food_id = 12345;
  assert.throws(() => restoreTables(db, orphan), problem('damaged'));
  assert.deepEqual(dumpTables(db), before);
});

test('files that are not a good copy are told apart', async () => {
  const good = backupOf(dumpTables((await usedPhone()).db));
  const text = JSON.stringify(good);
  assert.throws(() => parseBackup('hola', SCHEMA), problem('not_backup'));
  assert.throws(() => parseBackup('[1]', SCHEMA), problem('not_backup'));
  assert.throws(() => parseBackup('{"app":"earnburn"}', SCHEMA), problem('not_backup'));
  assert.throws(() => parseBackup(text.slice(0, text.length / 2), SCHEMA), problem('damaged'));
  assert.throws(() => parseBackup(JSON.stringify({ ...good, schema: SCHEMA + 1 }), SCHEMA), problem('newer'));
  assert.throws(() => parseBackup(JSON.stringify({ ...good, tables: { ...good.tables, weigh_ins: [{ date: '2026-12-20', kg: 'ochenta' }] } }), SCHEMA), problem('damaged'));
  const { foods, ...rest } = good.tables;
  assert.throws(() => parseBackup(JSON.stringify({ ...good, tables: rest }), SCHEMA), problem('damaged'));
});

test('a copy from an older version restores, with defaults for what it did not have', async () => {
  const tables = dumpTables((await usedPhone()).db);
  delete tables.shopping_items;
  for (const food of tables.foods) delete food.fiber_known;
  const { db } = await freshDb();
  restoreTables(db, parseBackup(JSON.stringify(backupOf(tables, { schema: SCHEMA - 1 })), SCHEMA).tables);
  const restored = dumpTables(db);
  assert.equal(restored.shopping_items.length, 0);
  assert.ok(restored.foods.every((f) => f.fiber_known === 1));
});

test('the summary counts days, not entries', async () => {
  assert.deepEqual(summarize(dumpTables((await usedPhone()).db)), { days: 2, recipes: 1, batches: 1, weighIns: 2 });
});
