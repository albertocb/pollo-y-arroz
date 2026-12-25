const test = require('node:test');
const assert = require('node:assert/strict');
const { canContribute, missingValues, productFields, sendContribution } = require('../.tmp-test/sources/offContribute');
const { parseProduct } = require('../.tmp-test/sources/openFoodFacts');

const milk = { barcode: '5060033810033', name: 'Semi skimmed milk', brand: 'Creamline', pack: null, language: 'en', per: '100ml', values: { kcal: 50, protein: 3.6, carbs: 4.8, fat: 1.8, fiber: null } };
const account = { user: 'cook', password: 'a&b=ñ', appUuid: 'f00d' };
const known = (product) => ({ status: 200, body: { status: 1, product } });
const unknown = { status: 404, body: { status: 0 } };
const saved = { status: 200, body: { status: 1, status_verbose: 'fields saved' } };
const photo = (kind) => ({ kind, file: new Blob(['jpeg'], { type: 'image/jpeg' }) });

/** Answers each request in turn and keeps what was asked. */
function server(...answers) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, form: typeof init.body === 'string' ? Object.fromEntries(new URLSearchParams(init.body)) : init.body });
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return { ok: answer.status < 400, status: answer.status, json: async () => { if (answer.html) throw new SyntaxError('html'); return answer.body; } };
  };
  return { calls, fetchImpl };
}

test('a new product is sent with its label values, signed, and never in the address', async () => {
  const { calls, fetchImpl } = server(unknown, saved);
  assert.deepEqual(await sendContribution(milk, [], account, '0.6.0', fetchImpl), { kind: 'sent' });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://world.openfoodfacts.org/cgi/product_jqm2.pl');
  assert.equal(calls[1].init.method, 'POST');
  assert.deepEqual(calls[1].form, {
    user_id: 'cook', password: 'a&b=ñ', app_name: 'Pollo y Arroz', app_version: '0.6.0', app_uuid: 'f00d',
    code: '5060033810033', lc: 'en', lang: 'en', product_name_en: 'Semi skimmed milk', add_brands: 'Creamline', add_countries: 'en:united-kingdom',
    nutrition_data_per: '100ml',
    'nutriment_energy-kcal': '50', 'nutriment_energy-kcal_unit': 'kcal',
    nutriment_proteins: '3.6', nutriment_proteins_unit: 'g',
    nutriment_carbohydrates: '4.8', nutriment_carbohydrates_unit: 'g',
    nutriment_fat: '1.8', nutriment_fat_unit: 'g',
  });
});

test('only what Open Food Facts lacks is sent: nothing already there is written over', () => {
  const coffee = parseProduct('8711000518441', { status: 1, product: { product_name: 'Kenco Smooth', brands: 'Kenco', nutriments: { proteins_100g: 0 } } });
  const fields = productFields({ ...milk, barcode: '8711000518441', pack: { amount: 500, unit: 'g' }, per: '100g' }, coffee);
  assert.deepEqual(Object.keys(fields).sort(), ['nutriment_carbohydrates', 'nutriment_carbohydrates_unit', 'nutriment_energy-kcal', 'nutriment_energy-kcal_unit', 'nutriment_fat', 'nutriment_fat_unit', 'nutrition_data_per'].sort());
  assert.deepEqual(missingValues(milk.values, coffee), ['kcal', 'carbs', 'fat']);
});

test('the pack contents go as printed, in g or ml, and values not typed are left out', () => {
  assert.equal(productFields({ ...milk, pack: { amount: 500, unit: 'g' }, per: '100g' }, null).quantity, '500 g');
  assert.equal(productFields({ ...milk, pack: { amount: 1136, unit: 'ml' } }, null).quantity, '1136 ml');
  assert.equal(productFields(milk, null).quantity, undefined);
  const none = productFields({ ...milk, values: { kcal: null, protein: null, carbs: null, fat: null, fiber: null } }, null);
  assert.ok(!Object.keys(none).some((k) => k.startsWith('nutri')));
});

test('shop-weighed codes and codes that are another country\'s product are not offered', () => {
  assert.ok(canContribute('5060033810033', null));
  assert.ok(canContribute('20000004', null)); // Aldi or Lidl own brand
  assert.ok(!canContribute('2012345678900', null)); // weighed in the shop
  const german = parseProduct('20000004', { status: 1, product: { product_name: 'Nussmix', countries_tags: ['en:germany'], nutriments: {} } });
  assert.ok(!canContribute('20000004', german));
});

test('a product somebody completed in the meantime is left alone', async () => {
  const { calls, fetchImpl } = server(known({ product_name: 'Milk', brands: 'Creamline', nutriments: { 'energy-kcal_100g': 49, proteins_100g: 3.5, carbohydrates_100g: 4.7, fat_100g: 1.7 } }));
  assert.deepEqual(await sendContribution(milk, [], account, null, fetchImpl), { kind: 'nothing_new' });
  assert.equal(calls.length, 1);
});

test('photos go after the values, each in its own field', async () => {
  const ok = { status: 200, body: { status: 'status ok' } };
  const { calls, fetchImpl } = server(unknown, saved, ok, ok);
  assert.deepEqual(await sendContribution(milk, [photo('front'), photo('nutrition')], account, null, fetchImpl), { kind: 'sent' });
  assert.equal(calls[2].url, 'https://world.openfoodfacts.org/cgi/product_image_upload.pl');
  assert.equal(calls[2].form.get('imagefield'), 'front_en');
  assert.equal(calls[2].form.get('imgupload_front_en').name, 'front_en.jpg');
  assert.equal(calls[3].form.get('imagefield'), 'nutrition_en');
});

test('a photo that fails is told apart; one that had already arrived counts as sent', async () => {
  const again = { status: 200, body: { status: 'status not ok', debug: ' - we have already received an image with this file size: 4' } };
  const { fetchImpl } = server(unknown, saved, again, new TypeError('Network request failed'));
  assert.deepEqual(await sendContribution(milk, [photo('front'), photo('nutrition')], account, null, fetchImpl), { kind: 'photos_failed', failed: ['nutrition'] });
});

test('wrong login, refusal and network trouble are told apart, and nothing is written when offline', async () => {
  const send = async (...answers) => {
    const s = server(...answers);
    return { ...(await sendContribution(milk, [], account, null, s.fetchImpl)), calls: s.calls.length };
  };
  assert.deepEqual(await send(unknown, { status: 403, html: true }), { kind: 'bad_login', calls: 2 });
  assert.deepEqual(await send(unknown, { status: 200, body: { status: 0, status_verbose: 'Edit against edit rules' } }), { kind: 'rejected', calls: 2 });
  assert.deepEqual(await send(unknown, { status: 200, html: true }), { kind: 'rejected', calls: 2 });
  assert.deepEqual(await send(unknown, { status: 503, body: {} }), { kind: 'offline', calls: 2 });
  assert.deepEqual(await send(new TypeError('Network request failed')), { kind: 'offline', calls: 1 });
});
