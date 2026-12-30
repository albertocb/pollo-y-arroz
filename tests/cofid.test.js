const test = require('node:test');
const assert = require('node:assert/strict');
const { suggestFoods } = require('../.tmp-test/sources/cofid');
const suggestCofid = (name) => suggestFoods(name, 'en');
const { COFID_ROWS } = require('../.tmp-test/sources/cofidFoods');
const { foodWords } = require('../.tmp-test/domain/nutrition/foodMatch');
const { parseProduct, maybeOtherProduct, scanNotice } = require('../.tmp-test/sources/openFoodFacts');
const { isRestrictedCode } = require('../.tmp-test/domain/nutrition/barcode');

const names = (name) => suggestCofid(name).map((f) => f.name);
const first = (name) => suggestCofid(name)[0]?.name;

test('the whole CoFID table is bundled, each row coherent in EU-label style', () => {
  assert.ok(COFID_ROWS.length > 2800);
  // CoFID itself gives 13-669 to two foods, so a row is its code and name.
  assert.equal(new Set(COFID_ROWS.map((r) => `${r[0]} ${r[1]}`)).size, COFID_ROWS.length);
  for (const [code, name, state, kcal, protein, carbs, fat, fiber] of COFID_ROWS) {
    assert.match(code, /^\d{2}-\d{3,4}$/);
    assert.ok(name && ['raw', 'cooked', 'ready'].includes(state), code);
    assert.ok(protein + carbs + fat <= 100.05, code);
    // Alcohol adds kcal in no macro, so kcal may exceed the macros but never fall short.
    const fromMacros = 4 * protein + 4 * carbs + 9 * fat + 2 * (fiber ?? 0);
    assert.ok(kcal >= Math.round(fromMacros) - 1, `${code}: ${kcal} vs ${fromMacros}`);
  }
});

test('supermarket products missing from OFF find their CoFID food', () => {
  assert.equal(first('Rosemary'), 'Rosemary, fresh');
  assert.equal(first('Fresh Rosemary 30g'), 'Rosemary, fresh');
  assert.equal(first('romero'), 'Rosemary, fresh');
  assert.equal(suggestFoods('romero fresco', 'es')[0].source, 'cofid');
  assert.match(suggestFoods('harina común', 'es')[0].name, /wheat, white, plain/);
  assert.match(suggestFoods('harina de fuerza', 'es')[0].name, /wheat, bread\/strong/);
  assert.match(suggestFoods('azúcar glas', 'es')[0].name, /icing/i);
  assert.match(suggestFoods('coco rallado', 'es')[0].name, /desiccated/);
  assert.equal(first('Mixed Nuts 250g'), 'Nuts, mixed');
  assert.ok(suggestCofid('Specially Selected Roasted & Salted Mixed Nuts').some((f) => f.name === 'Nuts, mixed'));
  assert.equal(first('frutos secos mixtos'), 'Nuts, mixed');
});

test('the bundled foods come first, in the phone\'s language, and fill CoFID\'s gaps', () => {
  const beans = suggestFoods('alubias negras', 'es')[0];
  assert.equal(beans.name, 'Alubias negras (caraotas)');
  assert.equal(beans.source, 'usda');
  assert.equal(suggestFoods('Black Beans', 'en')[0].name, 'Black beans, dried');
  assert.equal(suggestFoods('pechuga de pollo', 'es')[0].name, 'Pechuga de pollo');
  // A bundled CoFID food is not offered a second time from the full table.
  const lentils = suggestFoods('lentejas cocidas', 'es').map((f) => f.id);
  assert.equal(new Set(lentils).size, lentils.length);
  assert.ok(!lentils.includes('cofid:13-661:Lentils, green and brown, whole, dried, boiled in unsalted water'));
});

test('foods from Asian and African shops are there too', () => {
  assert.equal(first('Frozen Cassava'), 'Cassava, frozen, raw');
  assert.equal(first('yuca congelada'), 'Cassava, frozen, raw');
  assert.match(first('lentejas rojas secas'), /^Lentils, red, split, dried, raw/);
  assert.match(first('Chick Peas dried'), /^Beans, chick peas/);
});

test('names keep only the words that tell foods apart', () => {
  assert.deepEqual(foodWords('Mixed Nuts 250g'), ['mixed', 'nut']);
  assert.deepEqual(foodWords('Romero fresco'), ['rosemary', 'fresh']);
  assert.deepEqual(suggestCofid('250 g'), []);
});

test('chain-internal codes are told apart from worldwide ones', () => {
  assert.ok(isRestrictedCode('26228938')); // Aldi UK own brand
  assert.ok(isRestrictedCode('03421277'));
  assert.ok(isRestrictedCode('2012345678901')); // in-store
  assert.ok(!isRestrictedCode('5000159484695'));
  assert.ok(!isRestrictedCode('40084107'));
});

test('a chain code listed only for other countries warns that it may be another product', () => {
  const body = (countries) => ({ status: 1, product: { product_name: 'Rosemary', countries_tags: countries, nutriments: {} } });
  assert.ok(maybeOtherProduct(parseProduct('26228938', body(['en:germany']))));
  assert.ok(!maybeOtherProduct(parseProduct('26228938', body(['en:germany', 'en:united-kingdom']))));
  assert.ok(!maybeOtherProduct(parseProduct('26228938', body(undefined))));
  // A normal EAN-13 is the same product everywhere: no warning for imports.
  assert.ok(!maybeOtherProduct(parseProduct('7591002000011', body(['en:venezuela']))));
});

test('the English name is preferred to the generic one when there is no Spanish name', () => {
  const p = parseProduct('1', { status: 1, product: { product_name: 'Nüsse', product_name_en: 'Mixed nuts', nutriments: {} } });
  assert.equal(p.name, 'Mixed nuts');
});

test('the notice of a found product never says it is offline', () => {
  const t = (key) => key;
  const complete = { status: 1, product: { product_name: 'Beanz', countries_tags: ['en:united-kingdom'], nutriments: { 'energy-kcal_100g': 78, proteins_100g: 4.7, carbohydrates_100g: 12.5, fat_100g: 0.2 } } };
  assert.equal(scanNotice(parseProduct('5000157024671', complete), t), 'scan.found');
  const aldi = { status: 1, product: { product_name: 'Rosemary', countries_tags: ['en:germany'], nutriments: {} } };
  assert.equal(scanNotice(parseProduct('26228938', aldi), t), 'scan.incomplete\n\nscan.otherCountry');
  assert.equal(scanNotice(parseProduct('5000157024671', aldi), t), 'scan.incomplete');
});

test('suggestions are quick enough to follow typing', () => {
  suggestFoods('a primera', 'es');
  const start = process.hrtime.bigint();
  for (const q of ['alu', 'alubias', 'alubias negras', 'romero', 'Mixed Nuts 250g']) suggestFoods(q, 'es');
  const ms = Number(process.hrtime.bigint() - start) / 1e6 / 5;
  assert.ok(ms < 30, `${ms.toFixed(1)} ms per search`);
});
