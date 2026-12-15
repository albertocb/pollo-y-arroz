const test = require('node:test');
const assert = require('node:assert/strict');
const { en } = require('../.tmp-test/i18n/en');
const { es } = require('../.tmp-test/i18n/es');

test('every text exists in Spanish and English, and none is empty', () => {
  assert.deepEqual(Object.keys(es).sort(), Object.keys(en).sort());
  for (const [key, value] of [...Object.entries(es), ...Object.entries(en)]) assert.ok(value.trim(), `${key} is empty`);
});

test('every {variable} in Spanish also appears in English', () => {
  const vars = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(es)) assert.deepEqual(vars(es[key]), vars(en[key]), key);
});

test('variables are filled in', () => {
  const { translate } = require('../.tmp-test/i18n/index');
  assert.equal(translate('es', 'batches.left', { grams: '1.600' }), 'Quedan 1.600 g');
  assert.equal(translate('en', 'batches.left'), '{grams} g left');
});
