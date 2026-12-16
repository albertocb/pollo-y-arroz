import { desc, eq, isNotNull, sql } from 'drizzle-orm';
import { foods, logEntries } from '../db/schema';
import { matchesQuery } from '../domain/common/text';
import type { Language } from '../i18n';
import { GENERIC_FOODS, SOURCE_NAMES, type FoodState } from '../sources/genericFoods';
import type { Db } from './types';

export type Food = typeof foods.$inferSelect;
export type NewFood = { name: string; state: FoodState; kcal: number; protein: number; carbs: number; fat: number; fiber?: number; barcode?: string | null; brand?: string | null; source?: string };

export const USER_SOURCE = 'user';

/**
 * Adds the bundled generic foods, or refreshes their names and values, in the
 * phone's language. Safe to run on every start.
 */
export function seedGenericFoods(db: Db, language: Language): void {
    db.transaction((tx) => {
        for (const g of GENERIC_FOODS) {
            const values = { name: g.name[language], state: g.state, kcal: g.kcal, protein: g.protein, carbs: g.carbs, fat: g.fat, fiber: g.fiber, source: SOURCE_NAMES[g.source] };
            tx.insert(foods)
                .values({ ...values, genericKey: g.key })
                .onConflictDoUpdate({ target: foods.genericKey, set: values })
                .run();
        }
    });
}

export function createFood(db: Db, food: NewFood): number {
    const name = food.name.trim();
    if (!name) throw new RangeError('a food needs a name');
    for (const n of [food.kcal, food.protein, food.carbs, food.fat, food.fiber ?? 0]) if (!(n >= 0)) throw new RangeError('nutrients must be zero or more');
    if (food.protein + food.carbs + food.fat > 100) throw new RangeError('more than 100 g of macros in 100 g');
    const values = { ...food, name, fiber: food.fiber ?? 0, source: food.source ?? USER_SOURCE, barcode: food.barcode || null, brand: food.brand?.trim() || null };
    // Scanning a known barcode again corrects that food instead of adding a second one.
    const row = db
        .insert(foods)
        .values(values)
        .onConflictDoUpdate({ target: foods.barcode, set: { ...values, barcode: undefined } })
        .returning({ id: foods.id })
        .get();
    return row.id;
}

/** The food saved for a barcode, if it was scanned before. */
export function findFoodByBarcode(db: Db, barcode: string): Food | undefined {
    return db.select().from(foods).where(eq(foods.barcode, barcode)).get();
}

export function getFood(db: Db, id: number): Food | undefined {
    return db.select().from(foods).where(eq(foods.id, id)).get();
}

/** Foods whose name (or brand) has every word of the query, accents and case ignored; the user's own and scanned ones first. */
export function searchFoods(db: Db, query: string, limit = 40): Food[] {
    const all = db.select().from(foods).all();
    return all
        .filter((f) => matchesQuery(f.brand ? `${f.name} ${f.brand}` : f.name, query))
        .sort((a, b) => Number(!!a.genericKey) - Number(!!b.genericKey) || a.name.localeCompare(b.name, 'es'))
        .slice(0, limit);
}

/** Foods logged lately, most recent first, each once. */
export function recentFoods(db: Db, limit = 8): Food[] {
    const rows = db
        .select({ id: logEntries.foodId, last: sql<number>`max(${logEntries.id})` })
        .from(logEntries)
        .where(isNotNull(logEntries.foodId))
        .groupBy(logEntries.foodId)
        .orderBy(desc(sql`max(${logEntries.id})`))
        .limit(limit)
        .all();
    return rows.map((r) => getFood(db, r.id!)).filter((f): f is Food => !!f);
}
