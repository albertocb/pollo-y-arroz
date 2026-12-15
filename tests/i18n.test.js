const test = require('node:test');
const assert = require('node:assert/strict');
const { en } = require('../.tmp-test/i18n/en');
const { es } = require('../.tmp-test/i18n/es');

test('every text exists in Spanish and English, and none is empty', () => {
  assert.deepEqual(Object.keys(es).sort(), Object.keys(en).sort());
  for (const [key, value] of [...Object.entries(es), ...Object.entries(en)]) assert.ok(value.trim(), `${key} is empty`);
});
