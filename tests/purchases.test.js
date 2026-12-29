const test = require('node:test');
const assert = require('node:assert/strict');
const { installAppMocks, migrate, openDatabaseSync } = require('./helpers/sqlite');

installAppMocks();
const { drizzle } = require('drizzle-orm/expo-sqlite');
const schema = require('../.tmp-test/db/schema');
const { guessUse, packGramsOf, pendingShops, productName, rawFirst, searchNames } = require('../.tmp-test/domain/shopping/purchases');
const { saveLabel, saveUserAllergies, checkFoods } = require('../.tmp-test/repositories/allergens');
const { createBatch } = require('../.tmp-test/repositories/batches');
const { createFood, getFood, getGenericFood, ownFoodsLike, seedGenericFoods } = require('../.tmp-test/repositories/foods');
const P = require('../.tmp-test/repositories/purchases');
const { addToShopping, boughtPackGrams, listShopping } = require('../.tmp-test/repositories/shopping');
const { suggestForNames } = require('../.tmp-test/sources/cofid');

const TODAY = '2026-12-29';
const NOW = new Date(2026, 11, 29, 12);

// Invented products, as Buen Rollo shares them.
const product = (over) => ({ product_id: 'p1', supermarket_id: 'azul', supermarket_name: 'Azul', code: '100001', receipt_name: 'BANANAS 6PK', display_name: null, size_value: null, size_unit: null, ...over });
const bought = (over) => ({ purchase_id: 'r1-p1', product_id: 'p1', purchased_on: '2026-12-28', quantity: 1, weight_g: null, ...over });
const banana = product();
const chicken = product({ product_id: 'p2', code: '100002', receipt_name: 'CHKN BRST FILLET 650G', display_name: 'Chicken breast', size_value: 650, size_unit: 'g' });
const bread = product({ product_id: 'p3', code: '100003', receipt_name: 'WHITE BREAD 800G', display_name: 'White bread', size_value: 800, size_unit: 'g' });

async function freshDb() {
  const client = openDatabaseSync();
  client.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  await migrate(db);
  seedGenericFoods(db, 'es');
  return db;
}
const pending = (db, products, purchases) => P.listPending(db, products, purchases, TODAY);
const only = (shops) => shops[0].items[0];

test('purchases are grouped by shop and day, the latest first, without old ones or those whose product is missing', () => {
  const verde = product({ product_id: 'p9', supermarket_id: 'verde', supermarket_name: 'Verde' });
  const shops = pendingShops(
    [banana, verde],
    [bought(), bought({ purchase_id: 'r2-p1', quantity: 2 }), bought({ purchase_id: 'r3-p9', product_id: 'p9', purchased_on: '2026-12-29' }), bought({ purchase_id: 'old', purchased_on: '2026-12-14' }), bought({ purchase_id: 'x', product_id: 'missing' })],
    [],
    new Set(),
    TODAY,
  );
  assert.deepEqual(shops.map((s) => [s.supermarketName, s.date, s.items.length]), [['Verde', '2026-12-29', 1], ['Azul', '2026-12-28', 1]]);
  assert.equal(shops[1].items[0].quantity, 3);
  assert.deepEqual(shops[1].items[0].purchaseIds, ['r1-p1', 'r2-p1']);
});

test('names lose the pack size and the capitals of the receipt, and keep what the user wrote', () => {
  assert.equal(productName(product({ receipt_name: 'BEEF DICED 500G' })), 'Beef diced');
  assert.equal(productName(product({ receipt_name: '200G RASPBERRIES' })), 'Raspberries');
  assert.equal(productName(product({ receipt_name: 'COLA 6X330ML' })), 'Cola');
  assert.equal(productName(product({ display_name: 'Leche Semi 2pt' })), 'Leche Semi');
  assert.equal(productName(product({ display_name: 'Leche semidesnatada, 2 pintas' })), 'Leche semidesnatada');
  assert.equal(productName(product({ display_name: 'Plátanos, pack de 5' })), 'Plátanos');
  assert.equal(productName(product({ receipt_name: '500G' })), '500g');
  assert.deepEqual(searchNames(product({ display_name: 'bananas 6pk' })), ['bananas 6pk']);
});

test('the grams of a pack: weight, volume by density, share of a weighed product, or unknown', () => {
  const item = (p, over) => ({ product: product(p), quantity: 1, weightG: null, ...over });
  assert.equal(packGramsOf(item({ size_value: 650, size_unit: 'g' }), 1), 650);
  assert.equal(packGramsOf(item({ size_value: 1000, size_unit: 'ml' }), 0.92), 920);
  assert.equal(packGramsOf(item({ size_value: 5, size_unit: 'unit' }), 1), null);
  assert.equal(packGramsOf(item({}, { quantity: 2, weightG: 1230 }), 1), 615);
  assert.equal(packGramsOf(item({}), 1), null);
});

test('a product accepted once is known on the next receipt, also when Buen Rollo gives it another id', async () => {
  const db = await freshDb();
  const chickenFood = getGenericFood(db, 'chicken_breast_raw');
  const item = only(pending(db, [chicken], [bought({ purchase_id: 'a', product_id: 'p2' })]));
  assert.equal(item.match.kind, 'new');
  P.acceptPurchase(db, item, chickenFood.id, 'cook', NOW);
  assert.equal(boughtPackGrams(db, chickenFood.id), 650);
  // The bundled food is shared by every brand: its usual pack is not touched.
  assert.equal(getFood(db, chickenFood.id).packGrams, null);
  assert.deepEqual(pending(db, [chicken], [bought({ purchase_id: 'a', product_id: 'p2' })]), []);

  const again = { ...chicken, product_id: 'other' };
  const next = only(pending(db, [again], [bought({ purchase_id: 'b', product_id: 'other' })]));
  assert.deepEqual(next.match, { kind: 'known', foodId: chickenFood.id, use: 'cook' });
  P.acceptKnown(db, [next], NOW);
  assert.deepEqual(pending(db, [again], [bought({ purchase_id: 'b', product_id: 'other' })]), []);
});

test('the same code with another name, or the reverse, is asked; another shop is a new product', async () => {
  const db = await freshDb();
  const food = getGenericFood(db, 'banana');
  P.acceptPurchase(db, only(pending(db, [banana], [bought()])), food.id, 'eat', NOW);
  const match = (over) => only(pending(db, [product(over)], [bought({ purchase_id: 'n' })])).match;
  assert.deepEqual(match({ receipt_name: 'BANANAS 8PK' }), { kind: 'similar', foodId: food.id, use: 'eat' });
  assert.equal(match({ code: '999999' }).kind, 'similar');
  assert.equal(match({ code: null }).kind, 'similar');
  assert.equal(match({ supermarket_id: 'verde' }).kind, 'new');
});

test('two products without a code are not the same for that', async () => {
  const db = await freshDb();
  P.acceptPurchase(db, only(pending(db, [product({ code: null })], [bought()])), getGenericFood(db, 'banana').id, 'eat', NOW);
  assert.equal(only(pending(db, [product({ code: null, receipt_name: 'LEEKS' })], [bought({ purchase_id: 'n' })])).match.kind, 'new');
});

test('an ignored product does not ask again and can be brought back; leaving a receipt out decides nothing', async () => {
  const db = await freshDb();
  const both = [banana, chicken];
  const rows = [bought(), bought({ purchase_id: 'r1-p2', product_id: 'p2' })];
  P.ignoreProduct(db, pending(db, both, rows)[0].items.find((i) => i.product.product_id === 'p1'), TODAY);
  let [shop] = pending(db, both, rows);
  assert.deepEqual([shop.items.length, shop.ignored.length], [1, 1]);
  assert.deepEqual(pending(db, [banana], [bought()]), []);
  P.stopIgnoring(db, shop.ignored[0]);
  [shop] = pending(db, both, rows);
  assert.equal(shop.items.length, 2);
  P.dismissShop(db, shop, TODAY);
  assert.deepEqual(pending(db, both, rows), []);
  assert.equal(only(pending(db, both, [bought({ purchase_id: 'next' })])).match.kind, 'new');
  assert.deepEqual(listShopping(db), []);
});

test('what is to eat leaves on its own after two weeks and no batch takes it; what is to cook stays', async () => {
  const db = await freshDb();
  const [food, rice] = ['banana', 'rice_white_raw'].map((k) => getGenericFood(db, k).id);
  addToShopping(db, food, '2026-12-10T10:00:00.000Z', { use: 'eat' });
  addToShopping(db, rice, '2026-12-10T10:00:00.000Z');
  const names = (use, day) => listShopping(db, use, new Date(`2026-12-${day}T10:00:00.000Z`)).map((f) => f.id);
  assert.deepEqual(names('eat', 20), [food]);
  assert.deepEqual(names('eat', 25), []);
  assert.deepEqual(names(undefined, 25), [rice]);
  createBatch(db, { name: 'Arroz con plátano', cookedGrams: 500, cookedOn: '2026-12-11', ingredients: [{ foodId: food, rawGrams: 100 }, { foodId: rice, rawGrams: 200 }] });
  assert.deepEqual(names(undefined, 12), [food]);
  // Scanning it again keeps what it is for.
  addToShopping(db, food, '2026-12-12T10:00:00.000Z');
  assert.deepEqual(names('eat', 13), [food]);
});

test('moving a food between cook and eat is remembered for the next receipt', async () => {
  const db = await freshDb();
  const { id } = getGenericFood(db, 'banana');
  P.acceptPurchase(db, only(pending(db, [banana], [bought()])), id, 'cook', NOW);
  P.setShopUse(db, id, 'eat');
  assert.equal(listShopping(db, 'eat', NOW).length, 1);
  assert.equal(only(pending(db, [banana], [bought({ purchase_id: 'n' })])).match.use, 'eat');
});

test('a plain food is shared; one that depends on the brand gets its own, with its warnings', async () => {
  const db = await freshDb();
  const suggestion = (name) => suggestForNames([name], 'es').foods[0];
  assert.equal(P.foodFromSuggestion(db, banana, suggestion('BANANAS 6PK')), getGenericFood(db, 'banana').id);

  saveUserAllergies(db, [{ allergen: 'gluten', traces: true }, { allergen: 'milk', traces: true }], TODAY);
  const white = getGenericFood(db, 'bread_white');
  assert.equal(P.howToLink(db, white, bread), 'copy');
  const id = P.copyFoodFor(db, bread, white);
  assert.notEqual(id, white.id);
  const own = getFood(db, id);
  assert.deepEqual([own.name, own.genericKey, own.kcal], ['White bread', null, white.kcal]);
  const status = Object.fromEntries(checkFoods(db, [id]).map((f) => [f.allergen, f.status]));
  assert.deepEqual(status, { gluten: 'contains', milk: 'unconfirmed' });
});

test('a receipt name with an allergen is never lost behind a plain food', async () => {
  const db = await freshDb();
  saveUserAllergies(db, [{ allergen: 'fish', traces: true }], TODAY);
  const odd = product({ receipt_name: 'CHICKEN BREAST SALMON', display_name: 'Pechuga rellena' });
  const chickenFood = getGenericFood(db, 'chicken_breast_raw');
  assert.equal(P.howToLink(db, chickenFood, odd), 'copy');
  assert.equal(checkFoods(db, [P.copyFoodFor(db, odd, chickenFood)])[0].status, 'contains');
  assert.ok(P.checkSameFood(db, odd, chickenFood.id)[0].likely ?? P.checkProduct(db, odd, chickenFood)[0].status === 'contains');
});

test('another brand never inherits "not declared" from a label', async () => {
  const db = await freshDb();
  saveUserAllergies(db, [{ allergen: 'milk', traces: true }, { allergen: 'gluten', traces: true }], TODAY);
  const id = createFood(db, { name: 'Sliced loaf', state: 'ready', kcal: 250, protein: 9, carbs: 45, fat: 3, barcode: '4088600000001' });
  saveLabel(db, id, { gluten: 'contains' }, TODAY);
  const food = getFood(db, id);
  assert.equal(P.howToLink(db, food, bread), 'ask');
  const copy = getFood(db, P.copyFoodFor(db, bread, food));
  assert.equal(copy.barcode, null);
  assert.equal(copy.fiberKnown, false);
  const status = Object.fromEntries(checkFoods(db, [copy.id]).map((f) => [f.allergen, f.status]));
  assert.deepEqual(status, { gluten: 'contains', milk: 'unconfirmed' });
});

test('an own food linked to another product is asked before a second one shares it', async () => {
  const db = await freshDb();
  const id = createFood(db, { name: 'Leeks', state: 'raw', kcal: 25, protein: 1.6, carbs: 2.9, fat: 0.5 });
  const leeks = product({ receipt_name: 'LEEKS' });
  assert.equal(P.howToLink(db, getFood(db, id), leeks), 'share');
  P.acceptPurchase(db, only(pending(db, [leeks], [bought()])), id, 'cook', NOW);
  assert.equal(P.howToLink(db, getFood(db, id), leeks), 'share');
  assert.equal(P.howToLink(db, getFood(db, id), product({ receipt_name: 'LEEKS', supermarket_id: 'verde' })), 'ask');
  assert.deepEqual(ownFoodsLike(db, ['LEEKS 400G']).map((f) => f.id), [id]);
  const beef = createFood(db, { name: 'Ternera en dados', state: 'raw', kcal: 174, protein: 22.7, carbs: 0, fat: 9.3 });
  assert.deepEqual(ownFoodsLike(db, ['TURKEY DICED 500G', 'Pavo en dados']), []);
  assert.deepEqual(ownFoodsLike(db, ['BEEF DICED', 'Ternera en dados']).map((f) => f.id), [beef]);
});

test('a food is proposed only when the whole name is explained', () => {
  const sure = (...names) => suggestForNames(names, 'es').proposed?.name ?? null;
  assert.equal(sure('BANANAS 6PK'), 'Plátano');
  assert.equal(sure('MILK SEMI SKIM 1PT', 'Leche semidesnatada'), 'Leche semidesnatada');
  // The closest is beef extract, a stock cube: better to ask.
  assert.equal(sure('BEEF DICED 500G'), null);
  assert.equal(sure('REFUSE SACKS'), null);
  // Only cooked ones explain the whole name: raw meat must not get the values of a stew.
  assert.equal(sure('TURKEY DICED 500G', 'Pavo en dados'), null);
});

test('fruit is guessed to eat and oil to cook; to cook, raw values come before cooked ones', () => {
  const guess = (genericKey, state) => guessUse({ genericKey, state });
  assert.deepEqual([guess('banana', 'raw'), guess('olive_oil', 'ready'), guess('chicken_breast_raw', 'raw'), guess(null, 'ready'), guess(null, 'raw')], ['eat', 'cook', 'cook', 'eat', 'cook']);
  assert.deepEqual(rawFirst([{ n: 1, state: 'cooked' }, { n: 2, state: 'ready' }, { n: 3, state: 'raw' }, { n: 4, state: 'raw' }]).map((f) => f.n), [3, 4, 2, 1]);
});

test('every bundled food guessed to eat exists', async () => {
  const db = await freshDb();
  for (const key of ['banana', 'apple', 'orange', 'mango', 'watermelon', 'avocado', 'bread_white', 'bread_wholewheat', 'milk_whole', 'milk_semi', 'milk_skimmed', 'yogurt_plain', 'greek_yogurt_0', 'cottage_cheese', 'cheese_cured', 'almonds', 'walnuts', 'peanut_butter', 'beer', 'red_wine']) {
    assert.ok(getGenericFood(db, key), key);
    assert.equal(guessUse({ genericKey: key, state: 'raw' }), 'eat', key);
  }
});
