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
