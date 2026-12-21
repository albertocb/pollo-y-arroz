import { desc, eq, inArray } from 'drizzle-orm';
import { foods, shoppingItems } from '../db/schema';
import type { Food } from './foods';
import type { Db } from './types';

export type ShoppingItem = Food & { addedAt: string };

/** Puts a food on the shop list; scanning it again only moves it to the top. */
export function addToShopping(db: Db, foodId: number, at = new Date().toISOString()): void {
    db.insert(shoppingItems).values({ foodId, addedAt: at }).onConflictDoUpdate({ target: shoppingItems.foodId, set: { addedAt: at } }).run();
}

/** The foods of the shop not cooked yet, the last scanned first. */
export function listShopping(db: Db): ShoppingItem[] {
    return db
        .select({ food: foods, addedAt: shoppingItems.addedAt })
        .from(shoppingItems)
        .innerJoin(foods, eq(foods.id, shoppingItems.foodId))
        .orderBy(desc(shoppingItems.addedAt), desc(shoppingItems.foodId))
        .all()
        .map((r) => ({ ...r.food, addedAt: r.addedAt }));
}

/** Takes foods off the list: a batch used them, or the user removed them by hand. */
export function removeFromShopping(db: Db, foodIds: number[]): void {
    if (foodIds.length === 0) return;
    db.delete(shoppingItems).where(inArray(shoppingItems.foodId, foodIds)).run();
}

export function clearShopping(db: Db): void {
    db.delete(shoppingItems).run();
}
