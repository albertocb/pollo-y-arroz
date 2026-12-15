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
