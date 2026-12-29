const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, installAppMocks, migrate, openDatabaseSync, readMigrations } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');

test('every journal entry has its SQL file, in ascending order, and is bundled', () => {
  const { journal } = readMigrations();
  const bundle = fs.readFileSync(path.join(ROOT, 'drizzle/migrations.js'), 'utf8');
  journal.entries.forEach((entry, index) => {
    assert.equal(entry.idx, index);
    assert.ok(fs.existsSync(path.join(ROOT, 'drizzle', `${entry.tag}.sql`)), `${entry.tag}.sql is missing`);
    assert.ok(bundle.includes(`./${entry.tag}.sql`), `${entry.tag} is not imported in migrations.js`);
    if (index > 0) assert.ok(entry.when > journal.entries[index - 1].when);
  });
});

test('a fresh install migrates to the current schema', async () => {
  const client = openDatabaseSync();
  await migrate(drizzle(client));
  const tables = client.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
  assert.ok(tables.includes('profile'));
  for (const table of ['weigh_ins', 'foods', 'batches', 'batch_ingredients', 'log_entries']) assert.ok(tables.includes(table), table);
});

test('v0.2 adds recipes and barcodes to a v0.1 phone, keeping its batches', async () => {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client);
  await migrate(db, 1);
  client.raw.exec(`INSERT INTO foods (name, state, kcal, protein, carbs, fat, source) VALUES ('Pollo', 'raw', 120, 22.5, 0, 2.6, 'user');
    INSERT INTO batches (name, cooked_grams, kcal, protein, carbs, fat, fiber, cooked_on) VALUES ('Pollo al horno', 800, 1200, 225, 0, 26, 0, '2026-12-14');
    INSERT INTO batch_ingredients (batch_id, food_id, raw_grams) VALUES (1, 1, 1000);`);
  await migrate(db);
  const batch = client.raw.prepare('SELECT name, recipe_id FROM batches').get();
  assert.deepEqual({ ...batch }, { name: 'Pollo al horno', recipe_id: null });
  assert.equal(client.raw.prepare('SELECT barcode FROM foods').get().barcode, null);
  client.raw.exec(`INSERT INTO recipes (name) VALUES ('Pollo al horno'); UPDATE batches SET recipe_id = 1;`);
  // Deleting a recipe leaves its batches, unlinked.
  client.raw.exec('DELETE FROM recipes');
  assert.equal(client.raw.prepare('SELECT recipe_id FROM batches').get().recipe_id, null);
});

test('updating marks the old empty fibre of foods with carbohydrates as no data', async () => {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client);
  await migrate(db, 6);
  client.raw.exec(`INSERT INTO foods (name, state, kcal, protein, carbs, fat, fiber, source) VALUES
      ('Pan', 'ready', 250, 9, 45, 3, 0, 'user'),
      ('Pollo', 'raw', 106, 24, 0, 1.1, 0, 'user'),
      ('Avena', 'raw', 370, 13, 60, 7, 10, 'user');
    INSERT INTO foods (generic_key, name, state, kcal, protein, carbs, fat, fiber, source) VALUES ('egg_white_raw', 'Clara', 'raw', 43, 10.8, 0.5, 0, 0, 'CoFID');
    INSERT INTO batches (name, cooked_grams, kcal, protein, carbs, fat, fiber, cooked_on) VALUES ('Bocadillo', 300, 600, 40, 90, 6, 0, '2026-12-14');
    INSERT INTO batch_ingredients (batch_id, food_id, raw_grams) VALUES (1, 1, 200), (1, 2, 100);
    INSERT INTO log_entries (date, meal, food_id, name, grams, kcal, protein, carbs, fat, fiber) VALUES ('2026-12-14', 'lunch', 2, 'Pollo', 100, 106, 24, 0, 1.1, 0);
    INSERT INTO log_entries (date, meal, batch_id, name, grams, kcal, protein, carbs, fat, fiber) VALUES ('2026-12-14', 'dinner', 1, 'Bocadillo', 150, 300, 20, 45, 3, 0);`);
  await migrate(db);
  const known = Object.fromEntries(client.raw.prepare('SELECT name, fiber_known FROM foods').all().map((r) => [r.name, r.fiber_known]));
  assert.deepEqual(known, { Pan: 0, Pollo: 1, Avena: 1, Clara: 1 });
  assert.equal(client.raw.prepare('SELECT fiber_partial FROM batches').get().fiber_partial, 1);
  const entries = client.raw.prepare('SELECT name, fiber_partial FROM log_entries ORDER BY id').all().map((r) => [r.name, r.fiber_partial]);
  assert.deepEqual(entries, [['Pollo', 0], ['Bocadillo', 1]]);
});

test('updating from v0.4 adds the intake tables and keeps the diary and the profile', async () => {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client);
  await migrate(db, 7);
  client.raw.exec(`INSERT INTO profile (id, sex, height_cm) VALUES (1, 'male', 180);
    INSERT INTO log_entries (date, meal, name, grams, kcal, protein, carbs, fat, fiber) VALUES ('2026-12-14', 'lunch', 'Pollo', 100, 106, 24, 0, 1.1, 0);`);
  await migrate(db);
  assert.deepEqual({ ...client.raw.prepare('SELECT height_cm, water_target_ml, caffeine_limit_mg FROM profile').get() }, { height_cm: 180, water_target_ml: null, caffeine_limit_mg: null });
  assert.equal(client.raw.prepare('SELECT count(*) AS n FROM log_entries').get().n, 1);
  assert.equal(client.raw.prepare('SELECT count(*) AS n FROM intakes').get().n, 0);
});

test('updating from v0.5 adds an empty shop list and keeps the foods and batches', async () => {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client);
  await migrate(db, 9);
  client.raw.exec(`INSERT INTO foods (name, state, kcal, protein, carbs, fat, source) VALUES ('Pollo', 'raw', 106, 24, 0, 1.1, 'user');
    INSERT INTO batches (name, cooked_grams, kcal, protein, carbs, fat, fiber, cooked_on) VALUES ('Pollo', 450, 636, 144, 0, 6.6, 0, '2026-12-20');`);
  await migrate(db);
  assert.equal(client.raw.prepare('SELECT count(*) AS n FROM shopping_items').get().n, 0);
  assert.equal(client.raw.prepare('SELECT count(*) AS n FROM batches').get().n, 1);
  // Deleting a food takes it off the list too.
  client.raw.exec(`INSERT INTO shopping_items (food_id, added_at) VALUES (1, '2026-12-21T10:00:00Z');`);
  client.raw.exec(`DELETE FROM batches; DELETE FROM foods;`);
  assert.equal(client.raw.prepare('SELECT count(*) AS n FROM shopping_items').get().n, 0);
});

test('updating from v0.8.1 leaves allergies unsaid and the profile and foods as they were', async () => {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client);
  await migrate(db, 11);
  client.raw.exec(`INSERT INTO profile (id, sex, height_cm) VALUES (1, 'male', 180);
    INSERT INTO foods (name, state, kcal, protein, carbs, fat, source) VALUES ('Pollo', 'raw', 106, 24, 0, 1.1, 'user');`);
  await migrate(db);
  assert.deepEqual({ ...client.raw.prepare('SELECT height_cm, allergies_declared_on FROM profile').get() }, { height_cm: 180, allergies_declared_on: null });
  assert.equal(client.raw.prepare('SELECT count(*) AS n FROM foods').get().n, 1);
  assert.equal(client.raw.prepare('SELECT count(*) AS n FROM food_allergens').get().n, 0);
});

test('updating from v0.9 leaves every food by weight, with its values and what was logged untouched', async () => {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client);
  await migrate(db, 12);
  client.raw.exec(`INSERT INTO foods (name, state, kcal, protein, carbs, fat, source, pack_grams) VALUES ('Leche', 'ready', 50, 3.6, 4.8, 1.8, 'user', 1136);
    INSERT INTO log_entries (date, meal, food_id, name, grams, kcal, protein, carbs, fat, fiber) VALUES ('2026-12-24', 'breakfast', 1, 'Leche', 200, 100, 7.2, 9.6, 3.6, 0);`);
  const read = () => ['foods', 'log_entries'].map((t) => ({ ...client.raw.prepare(`SELECT * FROM ${t}`).get() }));
  const [food, entry] = read();
  await migrate(db);
  assert.deepEqual(read(), [{ ...food, density: null }, entry]);
});

test('updating keeps the shop list, all of it to cook, and a deleted food takes its product links', async () => {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client);
  await migrate(db, 13);
  client.raw.exec(`INSERT INTO foods (id, name, state, kcal, protein, carbs, fat, source) VALUES (1, 'Arroz', 'raw', 355, 8, 78, 1, 'user');
    INSERT INTO shopping_items (food_id, added_at) VALUES (1, '2026-12-21T10:00:00Z');`);
  await migrate(db);
  assert.deepEqual({ ...client.raw.prepare('SELECT * FROM shopping_items').get() }, { food_id: 1, added_at: '2026-12-21T10:00:00Z', use: 'cook', pack_grams: null });
  client.raw.exec(`INSERT INTO product_links (supermarket_id, receipt_name, food_id, use, linked_on) VALUES ('azul', 'RICE', 1, 'cook', '2026-12-29'); DELETE FROM foods;`);
  assert.equal(client.raw.prepare('SELECT count(*) AS n FROM product_links').get().n, 0);
});
