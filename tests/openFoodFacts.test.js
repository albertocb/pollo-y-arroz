const test = require('node:test');
const assert = require('node:assert/strict');
const { packGrams, packVolume, parseProduct, isComplete, lookupBarcode, productUrl } = require('../.tmp-test/sources/openFoodFacts');
const { isValidBarcode, normalizeBarcode, upcEToUpcA } = require('../.tmp-test/domain/nutrition/barcode');

// Trimmed from a real answer of the OFF v2 API (fields as requested by the app).
const yogurt = {
  code: '8480000123459',
  status: 1,
  product: {
    product_name: 'Greek style yogurt',
    product_name_es: 'Yogur griego natural',
    brands: 'Hacendado, Mercadona',
    nutriments: { 'energy-kcal_100g': 121, energy_100g: 506, proteins_100g: 3.5, carbohydrates_100g: 5.2, fat_100g: 9.6, fiber_100g: 0 },
  },
};

test('a product gives its Spanish name, first brand and values per 100 g', () => {
  const p = parseProduct('8480000123459', yogurt);
  assert.deepEqual(p, { barcode: '8480000123459', name: 'Yogur griego natural', brand: 'Hacendado', kcal: 121, protein: 3.5, carbs: 5.2, fat: 9.6, fiber: 0, countries: [], packGrams: null, packMl: null, per: '100g', allergens: { contains: [], mayContain: [] } });
  assert.ok(isComplete(p));
});

test('energy only in kJ is turned into kcal; missing values stay null', () => {
  const p = parseProduct('1', { status: 1, product: { product_name: 'Arroz', nutriments: { energy_100g: '1506', proteins_100g: '7,1' } } });
  assert.equal(p.kcal, 360);
  assert.equal(p.protein, 7.1);
  assert.equal(p.carbs, null);
  assert.equal(p.brand, null);
  assert.equal(isComplete(p), false);
});

test('unknown products and odd answers are not products', () => {
  assert.equal(parseProduct('1', { status: 0, status_verbose: 'product not found' }), null);
  assert.equal(parseProduct('1', null), null);
  assert.equal(parseProduct('1', 'oops'), null);
});

test('lookup sends only the barcode, names the app and tells found, not found and offline apart', async () => {
  const calls = [];
  const fake = (answer) => async (url, init) => {
    calls.push({ url, init });
    if (answer instanceof Error) throw answer;
    return { ok: answer.status === 200, status: answer.status, json: async () => answer.body };
  };
  assert.deepEqual((await lookupBarcode('8480000123459', fake({ status: 200, body: yogurt }))).kind, 'found');
  assert.equal(calls[0].url, productUrl('8480000123459'));
  assert.match(calls[0].url, /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/8480000123459\.json\?fields=/);
  assert.match(calls[0].init.headers['User-Agent'], /^PolloYArroz\//);
  assert.equal((await lookupBarcode('1', fake({ status: 404, body: { status: 0 } }))).kind, 'not_found');
  assert.equal((await lookupBarcode('1', fake({ status: 200, body: { status: 0 } }))).kind, 'not_found');
  assert.equal((await lookupBarcode('1', fake({ status: 503, body: {} }))).kind, 'offline');
  assert.equal((await lookupBarcode('1', fake(new TypeError('Network request failed')))).kind, 'offline');
});

test('barcodes: EAN-13, EAN-8 and UPC-A check digits', () => {
  assert.ok(isValidBarcode('4006381333931')); // EAN-13
  assert.ok(isValidBarcode('96385074')); // EAN-8
  assert.ok(isValidBarcode('036000291452')); // UPC-A
  assert.ok(!isValidBarcode('4006381333932'));
  assert.ok(!isValidBarcode('12345'));
  assert.ok(!isValidBarcode('abc'));
  assert.equal(normalizeBarcode(' 4006381 333931\n'), '4006381333931');
});

test('barcodes: 8 digits must pass the EAN-8 or the UPC-E check', () => {
  assert.ok(isValidBarcode('00011600')); // M&S eggs, a chain's own EAN-8
  assert.ok(!isValidBarcode('00011606')); // a misread of it
  assert.equal(upcEToUpcA('04252614'), '042100005264');
  assert.ok(isValidBarcode('04252614')); // UPC-E, checked as its UPC-A
  assert.ok(!isValidBarcode('04252615'));
  assert.equal(upcEToUpcA('21234567'), null);
});

test('the pack weight is read in grams, and a drink in ml is left out', () => {
  assert.equal(packGrams(500, 'g'), 500);
  assert.equal(packGrams('1', 'kg'), 1000);
  assert.equal(packGrams('2,5', 'KG'), 2500);
  assert.equal(packGrams(300, undefined), 300);
  assert.equal(packGrams(330, 'ml'), null);
  assert.equal(packGrams(0, 'g'), null);
  assert.equal(packGrams(undefined, 'g'), null);
  const p = parseProduct('5', { status: 1, product: { product_name: 'Chicken breast fillets', product_quantity: '650', product_quantity_unit: 'g', nutriments: {} } });
  assert.equal(p.packGrams, 650);
});

test('the pack weight is asked for with quantity, or OFF leaves it out', () => {
  const fields = new URL(productUrl('1')).searchParams.get('fields').split(',');
  for (const f of ['quantity', 'product_quantity', 'product_quantity_unit']) assert.ok(fields.includes(f), f);
});

test('a drink brings its volume and its values per 100 ml; ice cream keeps them per 100 g', () => {
  assert.equal(packVolume(1136, 'ml'), 1136);
  assert.equal(packVolume('1,5', 'l'), 1500);
  assert.equal(packVolume(33, 'cl'), 330);
  assert.equal(packVolume(500, 'g'), null);
  assert.equal(packVolume(500, undefined), null);
  assert.equal(packVolume(0, 'ml'), null);
  const read = (product) => { const { packGrams, packMl, per } = parseProduct('1', { status: 1, product }); return { packGrams, packMl, per }; };
  // OFF says "100g" for drinks too: the pack's unit decides.
  assert.deepEqual(read({ product_name: 'Milk', nutrition_data_per: '100g', product_quantity: 1136, product_quantity_unit: 'ml' }), { packGrams: null, packMl: 1136, per: '100ml' });
  assert.deepEqual(read({ product_name: 'Vanilla Ice Cream', product_quantity: 900, product_quantity_unit: 'ml' }), { packGrams: null, packMl: 900, per: '100g' });
  assert.deepEqual(read({ product_name: 'Milk', nutrition_data_per: '100ml' }), { packGrams: null, packMl: null, per: '100ml' });
  assert.match(productUrl('1'), /nutrition_data_per/);
});
