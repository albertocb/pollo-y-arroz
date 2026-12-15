import { desc, eq, isNotNull, sql } from 'drizzle-orm';
import { foods, logEntries } from '../db/schema';
import { matchesQuery } from '../domain/common/text';
import type { Language } from '../i18n';
import { GENERIC_FOODS, GENERIC_SOURCE, type FoodState } from '../sources/genericFoods';
import type { Db } from './types';

export type Food = typeof foods.$inferSelect;
export type NewFood = { name: string; state: FoodState; kcal: number; protein: number; carbs: number; fat: number; fiber?: number };

export const USER_SOURCE = 'user';

/**
 * Adds the bundled generic foods, or refreshes their names and values, in the
 * phone's language. Safe to run on every start.
 */
export function seedGenericFoods(db: Db, language: Language): void {
    db.transaction((tx) => {
        for (const g of GENERIC_FOODS) {
            const values = { name: g.name[language], state: g.state, kcal: g.kcal, protein: g.protein, carbs: g.carbs, fat: g.fat, fiber: g.fiber, source: GENERIC_SOURCE };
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
    const row = db
        .insert(foods)
        .values({ ...food, name, fiber: food.fiber ?? 0, source: USER_SOURCE })
        .returning({ id: foods.id })
        .get();
    return row.id;
}

export function getFood(db: Db, id: number): Food | undefined {
    return db.select().from(foods).where(eq(foods.id, id)).get();
}

/** Foods whose name has every word of the query, accents and case ignored; the user's own first. */
export function searchFoods(db: Db, query: string, limit = 40): Food[] {
    const all = db.select().from(foods).all();
    return all
        .filter((f) => matchesQuery(f.name, query))
        .sort((a, b) => Number(a.source !== USER_SOURCE) - Number(b.source !== USER_SOURCE) || a.name.localeCompare(b.name, 'es'))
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
