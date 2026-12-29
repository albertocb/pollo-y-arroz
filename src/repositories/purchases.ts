import { and, eq, inArray, lt, ne } from 'drizzle-orm';
import { foodAllergens, foods, handledPurchases, productLinks, shoppingItems } from '../db/schema';
import { addDays, localDate } from '../domain/common/dates';
import { check, type Allergen, type Finding } from '../domain/allergens/allergens';
import { GENERIC_ALLERGENS } from '../domain/allergens/generic';
import { allergensInName } from '../domain/allergens/names';
import { estimateDensity } from '../domain/nutrition/liquid';
import { FORGET_DAYS, packGramsOf, pendingShops, productKey, productName, searchNames, type LinkUse, type PendingItem, type PendingShop, type ProductLink, type SharedProduct, type SharedPurchase, type ShopUse } from '../domain/shopping/purchases';
import type { Suggestion } from '../sources/cofid';
import { SOURCE_NAMES } from '../sources/genericFoods';
import { foodChecks, getUserAllergies, productFacts, saveProductAllergens } from './allergens';
import { createFood, getFood, getGenericFood, type Food } from './foods';
import { addToShopping } from './shopping';
import type { Db } from './types';

/** What Buen Rollo shares and the user has not gone through yet. */
export function listPending(db: Db, products: readonly SharedProduct[], purchases: readonly SharedPurchase[], today = localDate()): PendingShop[] {
    if (!purchases.length) return [];
    const links: ProductLink[] = db.select().from(productLinks).all();
    const handled = new Set(db.select({ id: handledPurchases.purchaseId }).from(handledPurchases).all().map((r) => r.id));
    return pendingShops(products, purchases, links, handled, today);
}

function markHandled(db: Db, items: readonly PendingItem[], today: string): void {
    const rows = items.flatMap((i) => i.purchaseIds.map((purchaseId) => ({ purchaseId, purchasedOn: i.purchasedOn })));
    if (rows.length) db.insert(handledPurchases).values(rows).onConflictDoNothing().run();
    db.delete(handledPurchases).where(lt(handledPurchases.purchasedOn, addDays(today, -FORGET_DAYS))).run();
}

function saveLink(db: Db, item: PendingItem, foodId: number | null, use: LinkUse, today: string): void {
    db.insert(productLinks)
        .values({ ...productKey(item.product), foodId, use, linkedOn: today })
        .onConflictDoUpdate({ target: [productLinks.supermarketId, productLinks.code, productLinks.receiptName], set: { foodId, use, linkedOn: today } })
        .run();
}

/** Puts something bought on the shop list as this food and remembers it for the next receipt. Nothing is logged as eaten. */
export function acceptPurchase(db: Db, item: PendingItem, foodId: number, use: ShopUse, now = new Date()): void {
    db.transaction((tx) => {
        const food = getFood(tx, foodId);
        if (!food) throw new RangeError('the food does not exist');
        const today = localDate(now);
        saveLink(tx, item, foodId, use, today);
        const density = food.density ?? estimateDensity(productName(item.product), food, false);
        addToShopping(tx, foodId, now.toISOString(), { use, packGrams: packGramsOf(item, density) });
        markHandled(tx, [item], today);
    });
}

/** All the products linked before, at once. */
export function acceptKnown(db: Db, items: readonly PendingItem[], now = new Date()): void {
    db.transaction((tx) => {
        for (const item of items) if (item.match.kind === 'known') acceptPurchase(tx, item, item.match.foodId, item.match.use, now);
    });
}

/** Never offered again, in this receipt or the next ones, until the user changes it. */
export function ignoreProduct(db: Db, item: PendingItem, today = localDate()): void {
    saveLink(db, item, null, 'ignore', today);
}

/** Undoes `ignoreProduct`: the product is offered again. */
export function stopIgnoring(db: Db, item: PendingItem): void {
    const key = productKey(item.product);
    db.delete(productLinks)
        .where(and(eq(productLinks.supermarketId, key.supermarketId), eq(productLinks.code, key.code), eq(productLinks.receiptName, key.receiptName), eq(productLinks.use, 'ignore')))
        .run();
}

/** Leaves the rest of a receipt out, without deciding anything about its products. */
export function dismissShop(db: Db, shop: PendingShop, today = localDate()): void {
    db.transaction((tx) => markHandled(tx, [...shop.items, ...shop.ignored], today));
}

/** Moves a food between "to cook" and "to eat", now and in the next receipts. */
export function setShopUse(db: Db, foodId: number, use: ShopUse): void {
    db.transaction((tx) => {
        tx.update(shoppingItems).set({ use }).where(eq(shoppingItems.foodId, foodId)).run();
        tx.update(productLinks).set({ use }).where(and(eq(productLinks.foodId, foodId), ne(productLinks.use, 'ignore'))).run();
    });
}

/**
 * A bundled food that is what it is whatever the brand (chicken breast, a
 * banana). Bread or tinned tuna are not: what else they carry depends on the
 * pack, so each product gets its own food and its own label.
 */
export function isPlainFood(genericKey: string | null): boolean {
    const facts = genericKey ? GENERIC_ALLERGENS[genericKey] : undefined;
    return facts?.rest === 'natural' && !facts.unconfirmed?.length;
}

/** What the names of a product give away: "BREADED" is gluten also when the food picked has none. */
function nameHints(product: SharedProduct): Allergen[] {
    return [...new Set([productName(product), ...searchNames(product)].flatMap((n) => allergensInName(n)))];
}

/** What the similar food contains, plus what only the receipt's name says; the food's own name is read every time. */
function similarFor(product: SharedProduct, contains: readonly Allergen[]): Allergen[] {
    const read = allergensInName(productName(product));
    return [...new Set([...contains, ...nameHints(product).filter((a) => !read.includes(a))])];
}

function isSharedWith(product: SharedProduct, genericKey: string | null): boolean {
    const contains = genericKey ? (GENERIC_ALLERGENS[genericKey]?.contains ?? []) : [];
    return isPlainFood(genericKey) && nameHints(product).every((a) => contains.includes(a));
}

/** The food for a product the user said is like this one of the tables. */
export function foodFromSuggestion(db: Db, product: SharedProduct, s: Suggestion): number {
    if (isSharedWith(product, s.genericKey)) {
        const shared = getGenericFood(db, s.genericKey!);
        if (shared) return shared.id;
    }
    return db.transaction((tx) => {
        const id = createFood(tx, { name: productName(product), state: s.state, kcal: s.kcal, protein: s.protein, carbs: s.carbs, fat: s.fat, fiber: s.fiber, source: SOURCE_NAMES[s.source] });
        saveProductAllergens(tx, id, null, similarFor(product, s.allergens));
        return id;
    });
}

/**
 * What to do when the user says a product is this saved food. `share`: it is
 * the same whatever the brand. `copy`: a bundled food that depends on the
 * brand. `ask`: it has a label or a barcode of its own, or another product is
 * already linked to it, so only the user knows if it is the very same one.
 */
export function howToLink(db: Db, food: Food, product: SharedProduct): 'share' | 'copy' | 'ask' {
    if (food.genericKey) return isSharedWith(product, food.genericKey) ? 'share' : 'copy';
    if (food.barcode) return 'ask';
    if (db.select({ id: foodAllergens.foodId }).from(foodAllergens).where(and(eq(foodAllergens.foodId, food.id), inArray(foodAllergens.source, ['label', 'off']))).get()) return 'ask';
    const key = productKey(product);
    const others = db.select().from(productLinks).where(eq(productLinks.foodId, food.id)).all().some((l) => l.supermarketId !== key.supermarketId || l.code !== key.code || l.receiptName !== key.receiptName);
    return others ? 'ask' : 'share';
}

function containedIn(db: Db, food: Food): Allergen[] {
    const facts = db.select().from(foodAllergens).where(and(eq(foodAllergens.foodId, food.id), eq(foodAllergens.presence, 'contains'))).all().map((f) => f.allergen);
    const generic = food.genericKey ? (GENERIC_ALLERGENS[food.genericKey]?.contains ?? []) : [];
    return [...new Set([...facts, ...generic, ...allergensInName(food.name)])];
}

/**
 * A food of its own for a product with the values of a similar one. That
 * one's label says nothing of this product: what it contains stays as a
 * warning, and what it does not is left unconfirmed.
 */
export function copyFoodFor(db: Db, product: SharedProduct, food: Food): number {
    return db.transaction((tx) => {
        const id = createFood(tx, { name: productName(product), state: food.state, kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat, fiber: food.fiberKnown ? food.fiber : null, source: food.source, density: food.density });
        saveProductAllergens(tx, id, null, similarFor(product, containedIn(tx, food)));
        return id;
    });
}

/** The user's allergens in a product, before it is a food here: from the similar food and its own names. */
export function checkProduct(db: Db, product: SharedProduct, like: Suggestion | Food): Finding[] {
    const { allergens } = getUserAllergies(db);
    const contains = 'allergens' in like ? like.allergens : containedIn(db, like);
    return allergens.length ? check([{ id: 0, name: productName(product), generic: null, facts: productFacts(null, similarFor(product, contains)), hints: nameHints(product) }], allergens) : [];
}

/** The same for a product that is this very food: what is known of it, plus the product's names. */
export function checkSameFood(db: Db, product: SharedProduct, foodId: number): Finding[] {
    const { allergens } = getUserAllergies(db);
    return allergens.length ? check(foodChecks(db, [foodId]).map((c) => ({ ...c, hints: [...new Set([...(c.hints ?? []), ...nameHints(product)])] })), allergens) : [];
}

/** Names of the foods behind products recognised before. */
export function foodsById(db: Db, ids: readonly number[]): Map<number, Food> {
    if (!ids.length) return new Map();
    return new Map(db.select().from(foods).where(inArray(foods.id, [...ids])).all().map((f) => [f.id, f]));
}
