const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync, readMigrations } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { createFood, foodFromTable, getFood, getGenericFood, seedGenericFoods } = require('../.tmp-test/repositories/foods');
const { createBatch, getBatch } = require('../.tmp-test/repositories/batches');
const { batchParts, checkDishes, checkFoods, saveUserAllergies } = require('../.tmp-test/repositories/allergens');
const { createRecipe, deleteRecipe, getRecipe, listRecipes, ownKinds, recipeFromBatch, setRecipeAmounts, updateRecipe } = require('../.tmp-test/repositories/recipes');
const { dumpTables, makeBackup, parseBackup, restoreTables } = require('../.tmp-test/repositories/backup');
const { changesFromRecipe, scaleAmounts } = require('../.tmp-test/domain/nutrition/recipe');
const { batchTotal } = require('../.tmp-test/domain/nutrition/batch');
const { countedLines, keepAmounts, startBatch } = require('../.tmp-test/domain/recipes/lines');
const { endsInUnit, parseLine } = require('../.tmp-test/domain/recipes/parseLine');
const { appendStages, badNumbers, EMPTY_DETAILS, fromDraft, lineFrom, lineProblem, toDraft, untouched } = require('../.tmp-test/domain/recipes/draft');
const { goesAfter, perServing, range, rangeText, totalMinutes } = require('../.tmp-test/domain/recipes/summary');
const { suggestFoods } = require('../.tmp-test/sources/cofid');

const SCHEMA = readMigrations().journal.entries.length - 1;
const DAY = '2026-12-30';

async function openDb(upTo) {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db, upTo);
  return { db, raw: client.raw };
}

async function kitchen() {
  const { db, raw } = await openDb();
  seedGenericFoods(db, 'es');
  const id = (key) => getGenericFood(db, key).id;
  return { db, raw, chickpeas: id('chickpeas_raw'), oil: id('olive_oil'), chicken: id('chicken_breast_raw'), chorizo: id('chorizo'), onion: id('onion_raw'), butter: id('butter'), sugar: id('sugar') };
}

/** A short version of the stew: two stages with oil in both, salt and bay only in words, and an optional line. */
const stew = (k) => ({
  name: 'Garbanzos con pollo y chorizo',
  kind: 'stew',
  servingsMin: 8,
  servingsMax: 10,
  stages: [
    { name: 'Olla a presión', minutesMin: 24, unattended: true, instructions: 'Todo a la olla.' },
    { name: 'Chorizo y pollo', minutesMin: 10, minutesMax: 12, doneWhen: 'el pollo está dorado' },
    { name: 'Repartir' },
  ],
  ingredients: [
    { stage: 0, foodId: k.chickpeas, rawGrams: 600, format: 'remojados' },
    { stage: 0, foodId: k.oil, rawGrams: 14, measure: '1 cda.' },
    { stage: 0, name: 'sal', measure: '1 cda.' },
    { stage: 0, name: 'laurel', measure: '2 hojas' },
    { stage: 1, foodId: k.oil, rawGrams: 27, measure: '2 cdas.' },
    { stage: 1, foodId: k.chicken, rawGrams: 1000, format: 'en dados de 2 cm' },
    { stage: 1, foodId: k.onion, rawGrams: 400, measure: '2 medianas', estimated: true },
    { stage: 2, foodId: k.butter, rawGrams: 20, optional: true },
  ],
});

test('a recipe keeps its stages, how each line is written and the lines without a food', async () => {
  const k = await kitchen();
  const r = getRecipe(k.db, createRecipe(k.db, stew(k)));
  assert.deepEqual([r.kind, r.servingsMin, r.servingsMax, r.ovenC], ['stew', 8, 10, null]);
  assert.deepEqual(r.stages.map((s) => [s.name, s.minutesMin, s.minutesMax, s.unattended, s.doneWhen]), [['Olla a presión', 24, 24, true, null], ['Chorizo y pollo', 10, 12, false, 'el pollo está dorado'], ['Repartir', null, null, false, null]]);
  assert.deepEqual(r.ingredients.map((i) => [i.stage, i.name, i.rawGrams, i.measure]).slice(1, 5), [[0, 'Aceite de oliva', 14, '1 cda.'], [0, 'sal', null, '1 cda.'], [0, 'laurel', null, '2 hojas'], [1, 'Aceite de oliva', 27, '2 cdas.']]);
  // The same food adds up; words and optional lines add nothing.
  const expected = [[k.chickpeas, 600], [k.oil, 41], [k.chicken, 1000], [k.onion, 400]].reduce((n, [id, g]) => n + (getFood(k.db, id).kcal * g) / 100, 0);
  assert.ok(Math.abs(r.total.kcal - expected) < 1e-9);
  assert.equal(r.total.fiberPartial, false);
  assert.equal(listRecipes(k.db)[0].ingredientCount, 8);
  // Saving what was read changes nothing.
  updateRecipe(k.db, r.id, r);
  assert.deepEqual(getRecipe(k.db, r.id), r);
  // Nor does going through the editor.
  updateRecipe(k.db, r.id, { ...r, ...fromDraft(toDraft(r), String) });
  assert.deepEqual(getRecipe(k.db, r.id), r);
});

test('what cannot be a recipe is refused', async () => {
  const k = await kitchen();
  const bad = (ingredients, stages) => assert.throws(() => createRecipe(k.db, { name: 'X', ingredients, stages }), RangeError);
  bad([{ name: '  ' }]);
  bad([{ name: 'caldo', rawGrams: 200 }]);
  bad([{ foodId: k.oil, rawGrams: 0 }]);
  bad([{ foodId: k.oil, rawGrams: 5, stage: 0 }]);
  bad([{ foodId: k.oil, rawGrams: 5 }], [{ name: ' ' }]);
  assert.equal(listRecipes(k.db).length, 0);
  assert.ok(createRecipe(k.db, { name: 'Solo sal', ingredients: [{ name: 'sal' }] }));
});

test('a batch takes the weighed lines, each food once, and the rest is offered', async () => {
  const k = await kitchen();
  const r = getRecipe(k.db, createRecipe(k.db, stew(k)));
  const one = startBatch(r.ingredients);
  assert.deepEqual(one.ingredients.map((i) => [i.name, i.rawGrams]), [['Garbanzos', 600], ['Aceite de oliva', 41], ['Pechuga de pollo', 1000], ['Cebolla', 400]]);
  assert.deepEqual(one.offers.map((o) => [o.name, o.optional, o.weighed?.rawGrams ?? null]), [['sal', false, null], ['laurel', false, null], ['Mantequilla', true, 20]]);
  assert.ok(Math.abs(batchTotal(one.ingredients.map((i) => ({ rawGrams: i.rawGrams, per100g: i }))).kcal - r.total.kcal) < 1e-9);
  const double = startBatch(r.ingredients, 2);
  assert.deepEqual(double.ingredients.map((i) => i.rawGrams), [1200, 82, 2000, 800]);
  assert.equal(double.offers[2].weighed.rawGrams, 40);
  // Scaling alone is no change, also at a scale that rounds.
  for (const f of [0.5, 1, 1.5, 2]) assert.deepEqual(changesFromRecipe(scaleAmounts(countedLines(r.ingredients), f), startBatch(r.ingredients, f).ingredients), []);
});

test('an ingredient only in words warns by its name and is never confirmed, also in the batch and once the recipe is gone', async () => {
  const k = await kitchen();
  saveUserAllergies(k.db, [{ allergen: 'milk', traces: true }], DAY);
  const recipe = (extra) => createRecipe(k.db, { name: 'R', ingredients: [{ foodId: k.chickpeas, rawGrams: 100 }, ...extra] });
  const inRecipe = (id) => checkDishes(k.db, 'recipe', [id]).get(id)[0];
  assert.equal(inRecipe(recipe([])).status, 'by_nature');
  const salted = inRecipe(recipe([{ name: 'sal' }]));
  assert.deepEqual([salted.status, salted.foods.map((f) => f.name), salted.likely], ['unconfirmed', ['sal'], undefined]);
  const id = recipe([{ name: 'laurel' }, { name: 'caldo', format: 'con mantequilla' }]);
  const found = inRecipe(id);
  assert.equal(found.status, 'unconfirmed');
  assert.deepEqual(found.likely.map((f) => f.name), ['caldo, con mantequilla']);
  assert.ok(found.foods.every((f) => f.id < 0), 'words never look like a saved food');

  const { ingredients, offers } = startBatch(getRecipe(k.db, id).ingredients);
  const batchId = createBatch(k.db, { name: 'R', cookedGrams: 300, cookedOn: DAY, recipeId: id, ingredients, extras: offers });
  assert.deepEqual(batchParts(k.db, batchId), [k.chickpeas, 'laurel', 'caldo, con mantequilla']);
  deleteRecipe(k.db, id);
  assert.deepEqual(checkDishes(k.db, 'batch', [batchId]).get(batchId)[0].likely.map((f) => f.name), ['caldo, con mantequilla']);
  assert.deepEqual(checkFoods(k.db, batchParts(k.db, batchId)), [checkDishes(k.db, 'batch', [batchId]).get(batchId)[0]]);
  // A food that goes unweighed is still that food.
  const greased = recipe([{ foodId: k.butter, format: 'para el molde' }]);
  assert.equal(inRecipe(greased).status, 'contains');
  const again = getRecipe(k.db, recipeFromBatch(k.db, batchId));
  assert.deepEqual(again.ingredients.map((i) => i.name), ['Garbanzos', 'laurel', 'caldo, con mantequilla']);
});

test('keeping a batch in its recipe changes grams and nothing else', async () => {
  const k = await kitchen();
  const id = createRecipe(k.db, stew(k));
  const before = getRecipe(k.db, id);
  const start = startBatch(before.ingredients).ingredients.map(({ foodId, rawGrams }) => ({ foodId, rawGrams }));
  setRecipeAmounts(k.db, id, start);
  assert.deepEqual(getRecipe(k.db, id), before);

  // Twice the oil, no onion, chorizo new, and the optional butter weighed at 25 g.
  setRecipeAmounts(k.db, id, [{ foodId: k.chickpeas, rawGrams: 600 }, { foodId: k.oil, rawGrams: 82 }, { foodId: k.chicken, rawGrams: 1000 }, { foodId: k.butter, rawGrams: 25, optional: true }, { foodId: k.chorizo, rawGrams: 225 }]);
  const after = getRecipe(k.db, id);
  assert.deepEqual(after.stages, before.stages);
  assert.deepEqual(
    after.ingredients.map((i) => [i.stage, i.name, i.rawGrams, i.measure, i.optional]),
    [[0, 'Garbanzos', 600, null, false], [0, 'Aceite de oliva', 28, null, false], [0, 'sal', null, '1 cda.', false], [0, 'laurel', null, '2 hojas', false], [1, 'Aceite de oliva', 54, null, false], [1, 'Pechuga de pollo', 1000, null, false], [2, 'Mantequilla', 25, null, true], [null, 'Chorizo', 225, null, false]],
  );
  assert.equal(after.servingsMin, 8);
  setRecipeAmounts(k.db, id, start, 2);
  assert.deepEqual([getRecipe(k.db, id).servingsMin, getRecipe(k.db, id).servingsMax], [16, 20]);
  // Shares are rounded, the total is not.
  const thirds = keepAmounts([10, 10, 10].map((rawGrams) => ({ foodId: 1, rawGrams, optional: false, measure: null, estimated: false })), [{ foodId: 1, rawGrams: 100 }]).lines.map((l) => l.rawGrams);
  assert.ok(Math.abs(thirds.reduce((a, b) => a + b) - 100) < 1e-9);
});

test("a kind the user writes offers the stages of its latest recipe, and changing them changes no recipe", async () => {
  const k = await kitchen();
  const line = [{ foodId: k.oil, rawGrams: 5 }];
  const first = createRecipe(k.db, { name: 'A', kind: 'Arroces', stages: [{ name: 'Sofreír' }], ingredients: line });
  createRecipe(k.db, { name: 'B', kind: 'arroces', stages: [{ name: 'Sofrito' }, { name: 'Reposar', unattended: true }], ingredients: line });
  createRecipe(k.db, { name: 'C', kind: 'cake', stages: [{ name: 'Batir' }], ingredients: line });
  assert.deepEqual(ownKinds(k.db), [{ kind: 'arroces', stages: [{ name: 'Sofrito', unattended: false }, { name: 'Reposar', unattended: true }] }]);
  assert.deepEqual(getRecipe(k.db, first).stages.map((s) => s.name), ['Sofreír']);
});

test('updating from v0.11 keeps every recipe and batch, with its photo and in the same order', async () => {
  const { db, raw } = await openDb(14);
  raw.exec(`INSERT INTO foods (id, name, state, kcal, protein, carbs, fat, source) VALUES (1, 'Garbanzos', 'raw', 378, 20, 50, 6, 'user'), (2, 'Aceite', 'ready', 899, 0, 0, 99, 'user');
    INSERT INTO recipes (id, name, notes, photo_uri, freezes) VALUES (3, 'Garbanzos', 'Remojar', 'file:///x/recipe-1.jpg', 'well'), (4, 'Vieja', NULL, NULL, NULL);
    INSERT INTO recipe_ingredients (id, recipe_id, food_id, raw_grams) VALUES (11, 3, 1, 500.5), (12, 3, 2, 30), (13, 4, 1, 100), (15, 3, 1, 50);
    INSERT INTO batches (id, name, cooked_grams, kcal, protein, carbs, fat, fiber, cooked_on, recipe_id, recipe_scale) VALUES (5, 'Tanda', 800, 1200, 225, 0, 26, 0, '2026-12-20', 3, 1.5);
    INSERT INTO batch_ingredients (batch_id, food_id, raw_grams) VALUES (5, 1, 750);`);
  const read = (sql) => raw.prepare(sql).all().map((r) => ({ ...r }));
  const [recipesBefore, linesBefore, batchesBefore] = ['recipes', 'recipe_ingredients', 'batches'].map((t) => read(`SELECT * FROM ${t}`));
  await migrate(db);
  assert.deepEqual(read('SELECT * FROM recipes'), recipesBefore.map((r) => ({ ...r, kind: null, servings_min: null, servings_max: null, tins: null, tin_cm: null, oven_c: null, oven_fan_c: null })));
  assert.deepEqual(read('SELECT * FROM recipe_ingredients'), linesBefore.map((l) => ({ ...l, stage_id: null, name: null, measure: null, format: null, estimated: 0, optional: 0 })));
  assert.deepEqual(read('SELECT * FROM batches'), batchesBefore);
  assert.equal(raw.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
  assert.equal(read('PRAGMA foreign_key_check').length, 0);
  const r = getRecipe(db, 3);
  assert.deepEqual([r.stages, r.ingredients.map((i) => i.rawGrams), r.timesCooked], [[], [500.5, 30, 50], 1]);
  assert.deepEqual(getBatch(db, 5).extras, []);
  // New lines do not reuse old ids, and a recipe still takes its lines with it.
  updateRecipe(db, 3, r);
  assert.ok(raw.prepare('SELECT min(id) AS id FROM recipe_ingredients WHERE recipe_id = 3').get().id > 15);
  deleteRecipe(db, 3);
  assert.equal(raw.prepare('SELECT count(*) AS n FROM recipe_ingredients').get().n, 1);
});

test('a copy made by v0.11 restores whole on this version', async () => {
  const old = await openDb(14);
  old.raw.exec(`INSERT INTO foods (id, name, state, kcal, protein, carbs, fat, source) VALUES (1, 'Garbanzos', 'raw', 378, 20, 50, 6, 'user');
    INSERT INTO recipes (id, name, notes) VALUES (3, 'Garbanzos', 'Remojar');
    INSERT INTO recipe_ingredients (recipe_id, food_id, raw_grams) VALUES (3, 1, 500), (3, 1, 20);`);
  const names = old.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'").all().map((r) => r.name);
  const tables = Object.fromEntries(names.map((n) => [n, old.raw.prepare(`SELECT * FROM ${n}`).all().map((r) => ({ ...r }))]));
  assert.ok(!('recipe_stages' in tables));
  const text = JSON.stringify(makeBackup({ schema: 14, createdAt: '2026-12-29T10:00:00.000Z', appVersion: '0.11.0', settings: {}, photos: {}, tables }));
  // On a phone that already has recipes with stages: they give way to the copy's.
  const k = await kitchen();
  createRecipe(k.db, stew(k));
  restoreTables(k.db, parseBackup(text, SCHEMA).tables);
  const r = getRecipe(k.db, 3);
  assert.deepEqual([r.name, r.notes, r.kind, r.stages, r.ingredients.map((i) => i.rawGrams)], ['Garbanzos', 'Remojar', null, [], [500, 20]]);
  assert.deepEqual([listRecipes(k.db).length, dumpTables(k.db).recipe_stages.length], [1, 0]);
});

test('a copy with stages restores them, each line in its own', async () => {
  const k = await kitchen();
  const id = createRecipe(k.db, stew(k));
  const { ingredients, offers } = startBatch(getRecipe(k.db, id).ingredients);
  const batchId = createBatch(k.db, { name: 'T', cookedGrams: 3000, cookedOn: DAY, recipeId: id, ingredients, extras: offers.filter((o) => !o.optional) });
  const text = JSON.stringify(makeBackup({ schema: SCHEMA, createdAt: '2026-12-30T10:00:00.000Z', appVersion: null, settings: {}, photos: {}, tables: dumpTables(k.db) }));
  const { db } = await openDb();
  restoreTables(db, parseBackup(text, SCHEMA).tables);
  assert.deepEqual(getRecipe(db, id), getRecipe(k.db, id));
  assert.deepEqual(getBatch(db, batchId), getBatch(k.db, batchId));
  assert.deepEqual(getBatch(db, batchId).extras.map((e) => e.name), ['sal', 'laurel']);
});

test('a line is read the way recipes are written', () => {
  const read = (text) => {
    const { name, amount, unit, measure, format, estimated } = parseLine(text);
    return [name, amount && `${amount} ${unit}`, measure, format, estimated].map((x) => x || null);
  };
  const cases = [
    ['600 g garbanzos secos, remojados', 'garbanzos secos', '600 g', null, 'remojados', null],
    ['1 cda. aceite de oliva 14 g', 'aceite de oliva', '14 g', '1 cda.', null, null],
    ['1 cda. rasa de levadura química', 'levadura química', null, '1 cda. rasa', null, null],
    ['1 cabeza de ajo, en dientes enteros', 'ajo', null, '1 cabeza', 'en dientes enteros', null],
    ['1 ramillete de romero', 'romero', null, '1 ramillete', null, null],
    ['2 hojas laurel', 'laurel', null, '2 hojas', null, null],
    ['pimienta al gusto', 'pimienta', null, 'al gusto', null, null],
    ['225 g chorizo en láminas finas', 'chorizo', '225 g', null, 'en láminas finas', null],
    ['1 kg pechuga de pollo sin piel en dados de 2 cm', 'pechuga de pollo sin piel', '1000 g', null, 'en dados de 2 cm', null],
    ['~400 g cebolla en dados (2 medianas)', 'cebolla', '400 g', '2 medianas', 'en dados', true],
    ['unos 525 g de papa en dados (3 o 4)', 'papa', '525 g', '3 o 4', 'en dados', true],
    ['3 o 4 dientes de ajo en láminas', 'ajo', null, '3 o 4 dientes', 'en láminas', null],
    ['1/3 limón, exprimido', 'limón', null, '1/3', 'exprimido', null],
    ['4 huevos', 'huevos', null, '4', null, null],
    ['1.000 g arroz', 'arroz', '1000 g', null, null, null],
    ['1,5 kg patata', 'patata', '1500 g', null, null, null],
    ['200 ml leche', 'leche', '200 ml', null, null, null],
    ['1 lata de dulce de leche, 397 g', 'dulce de leche', '397 g', '1 lata', null, null],
    ['azúcar glas', 'azúcar glas', null, null, null, null],
    ['Atún en aceite', 'Atún en aceite', null, null, null, null],
    ['', '', null, null, null, null],
  ];
  for (const [text, ...expected] of cases) assert.deepEqual(read(text), [expected[0] || null, ...expected.slice(1)], text);
  for (const text of ['30 g coco rallado, opcional', '30 g coco rallado (opcional)', 'opcional: 30 g coco rallado', 'opcional, 30 g coco rallado']) {
    const { name, amount, format, optional } = parseLine(text);
    assert.deepEqual([name, amount, format, optional], ['coco rallado', 30, null, true], text);
  }
  assert.equal(parseLine('coco rallado').optional, false);
  assert.equal(lineFrom(parseLine('coco rallado, opcional'), null, 1).optional, true);
});

test('a food without grams is not saved in silence', async () => {
  const k = await kitchen();
  const f = getFood(k.db, k.oil);
  const food = { ...f, foodId: f.id };
  const line = (text, picked = food) => lineFrom(parseLine(text), picked, 1);
  assert.equal(lineProblem(line('1 cda. aceite')), 'grams');
  assert.equal(lineProblem(line('1 cda. aceite 14 g')), null);
  assert.equal(lineProblem(line('aceite al gusto')), null);
  assert.equal(lineProblem({ ...line('1 cda. aceite'), unweighed: true }), null);
  assert.equal(lineProblem(line('sal', null)), null);
  // Grams of something without a food count for nothing: they are only how it is written.
  const stock = line('200 g caldo', null);
  assert.deepEqual([stock.rawGrams, stock.measure, lineProblem(stock)], ['', '200 g', null]);
  // Millilitres of a food without a density are not grams.
  assert.deepEqual([line('200 ml aceite').measure, lineProblem(line('200 ml aceite'))], ['200 ml', 'grams']);
  assert.equal(lineFrom(parseLine('200 ml aceite'), { ...food, density: 0.92 }, null).unit, 'ml');
});

test('the draft drops empty stages, names the ones without a name and spots what is no number', () => {
  const stages = appendStages([], [{ name: 'Hornear', unattended: true }, { name: '', unattended: false }, { name: '', unattended: false }]);
  assert.deepEqual(stages.map((s) => s.key), [1, 2, 3]);
  stages[2].instructions = 'Algo';
  const line = lineFrom(parseLine('sal'), null, 3);
  const d = { ...EMPTY_DETAILS, servingsMax: '10', ovenC: '180', stages, ingredients: [line] };
  const saved = fromDraft(d, (n) => `Etapa ${n}`);
  assert.deepEqual([saved.stages.map((s) => s.name), saved.ingredients[0].stage, saved.ovenC, saved.servingsMax], [['Hornear', 'Etapa 2'], 1, 180, 10]);
  assert.equal(untouched({ stages: [stages[0]], ingredients: [line] }), true);
  assert.equal(untouched(d), false);
  assert.equal(badNumbers(d), false);
  assert.equal(badNumbers({ ...d, tins: 'dos' }), true);
});

test('the summary gives ranges, not false precision', () => {
  assert.deepEqual(range(null, 10), { min: 10, max: 10 });
  assert.deepEqual(range(10, 8), { min: 8, max: 10 });
  assert.equal(rangeText({ min: 8, max: 10 }, 'a'), '8 a 10');
  assert.equal(rangeText({ min: 10, max: 10 }, 'a'), '10');
  assert.equal(totalMinutes([{ minutesMin: null, minutesMax: null }]), null);
  assert.deepEqual(totalMinutes([{ minutesMin: 24, minutesMax: 24 }, { minutesMin: null, minutesMax: null }, { minutesMin: 10, minutesMax: 15 }]), { min: 34, max: 39 });
  assert.deepEqual(perServing({ kcal: 5000, protein: 333, carbs: 0, fat: 0 }, { min: 8, max: 10 }, 'kcal'), { min: 500, max: 630 });
  assert.equal(goesAfter('al gusto'), true);
  assert.equal(goesAfter('2 hojas'), false);
  for (const measure of ['2 hojas', '1 cda.', '1 cda. rasa', '3 o 4 dientes', '1 lata']) assert.equal(endsInUnit(measure), true, measure);
  for (const measure of ['2 medianas', '3 o 4', '1/3', 'al gusto', null]) assert.equal(endsInUnit(measure), false, String(measure));
});

test('a food of the tables is saved under the name the user gave it, with what it contains', async () => {
  const k = await kitchen();
  saveUserAllergies(k.db, [{ allergen: 'gluten', traces: true }], DAY);
  const flour = suggestFoods('harina de trigo', 'es', 6).find((s) => s.genericKey === null && s.allergens.includes('gluten'));
  const id = foodFromTable(k.db, 'Harina común', flour);
  assert.deepEqual([getFood(k.db, id).name, getFood(k.db, id).source.startsWith('CoFID')], ['Harina común', true]);
  assert.equal(checkFoods(k.db, [id])[0].status, 'contains');
  const onion = suggestFoods('cebolla', 'es', 3).find((s) => s.genericKey === 'onion_raw');
  assert.equal(foodFromTable(k.db, 'cebolla', onion), k.onion);
});

test('who marks no allergy gets no allergen warning, whether they said so or never did', async () => {
  const k = await kitchen();
  const id = createRecipe(k.db, { name: 'Prueba', ingredients: [{ foodId: k.butter, rawGrams: 100 }, { foodId: k.chorizo, rawGrams: 50 }, { foodId: null, name: 'sal' }, { foodId: null, name: 'mantequilla para los moldes' }] });
  const batchId = createBatch(k.db, { name: 'T', cookedGrams: 500, cookedOn: DAY, recipeId: id, ingredients: [{ foodId: k.butter, rawGrams: 100 }], extras: [{ foodId: null, name: 'sal' }] });
  const warned = () => [checkFoods(k.db, [k.butter, k.chorizo, 'sal', 'mantequilla para los moldes']).length, checkFoods(k.db, batchParts(k.db, batchId)).length, (checkDishes(k.db, 'recipe', [id]).get(id) ?? []).length];
  assert.deepEqual(warned(), [0, 0, 0]);
  saveUserAllergies(k.db, []);
  assert.deepEqual(warned(), [0, 0, 0]);
  saveUserAllergies(k.db, [{ allergen: 'milk', traces: true }]);
  assert.deepEqual(warned(), [1, 1, 1]);
});
