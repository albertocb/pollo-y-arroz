import { and, desc, eq, gte, inArray, or } from 'drizzle-orm';
import { foods, shoppingItems } from '../db/schema';
import type { ShopUse } from '../domain/shopping/purchases';
import type { Food } from './foods';
import type { Db } from './types';

/** `use` and `boughtGrams` are of this shop; `packGrams` is still the food's usual pack. */
export type ShoppingItem = Food & { addedAt: string; use: ShopUse; boughtGrams: number | null };

/** What is bought to eat as it is leaves the list after this long: nobody takes off a yogurt by hand. */
export const EAT_DAYS = 14;

/**
 * Puts a food on the shop list; adding it again only moves it to the top.
 * Without `use`, a food already there keeps its own and a new one is to cook.
 */
export function addToShopping(db: Db, foodId: number, at = new Date().toISOString(), { use, packGrams = null }: { use?: ShopUse; packGrams?: number | null } = {}): void {
    db.insert(shoppingItems)
        .values({ foodId, addedAt: at, use: use ?? 'cook', packGrams })
        .onConflictDoUpdate({ target: shoppingItems.foodId, set: { addedAt: at, packGrams, ...(use ? { use } : {}) } })
        .run();
}

/** The foods of the shop still to use, the last added first; all of them or those for one use. */
export function listShopping(db: Db, use?: ShopUse, now = new Date()): ShoppingItem[] {
    const since = new Date(now.getTime() - EAT_DAYS * 86_400_000).toISOString();
    return db
        .select({ food: foods, item: shoppingItems })
        .from(shoppingItems)
        .innerJoin(foods, eq(foods.id, shoppingItems.foodId))
        .where(and(use ? eq(shoppingItems.use, use) : undefined, or(eq(shoppingItems.use, 'cook'), gte(shoppingItems.addedAt, since))))
        .orderBy(desc(shoppingItems.addedAt), desc(shoppingItems.foodId))
        .all()
        .map((r) => ({ ...r.food, addedAt: r.item.addedAt, use: r.item.use, boughtGrams: r.item.packGrams }));
}

/** Grams of the pack bought last, if this food is on the list and the receipt said. */
export function boughtPackGrams(db: Db, foodId: number): number | null {
    return db.select({ grams: shoppingItems.packGrams }).from(shoppingItems).where(eq(shoppingItems.foodId, foodId)).get()?.grams ?? null;
}

/** Takes foods off the list: the user removed them by hand. */
export function removeFromShopping(db: Db, foodIds: number[]): void {
    if (foodIds.length === 0) return;
    db.delete(shoppingItems).where(inArray(shoppingItems.foodId, foodIds)).run();
}

export function clearShopping(db: Db): void {
    db.delete(shoppingItems).run();
}
