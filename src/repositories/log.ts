import { and, asc, eq, gte, lte, sql } from 'drizzle-orm';
import { batches, foods, logEntries } from '../db/schema';
import { add, portionByWeight, scale, ZERO, type Nutrients } from '../domain/nutrition/batch';
import type { Meal } from '../domain/nutrition/meals';
import type { Db } from './types';

export type LogEntry = typeof logEntries.$inferSelect;

/** Logs grams of a food; the nutrients are copied so later edits of the food do not rewrite the day. */
export function logFood(db: Db, entry: { date: string; meal: Meal; foodId: number; grams: number }): number {
    if (!(entry.grams > 0)) throw new RangeError('grams must be more than 0');
    const food = db.select().from(foods).where(eq(foods.id, entry.foodId)).get();
    if (!food) throw new RangeError(`food ${entry.foodId} does not exist`);
    const n = scale(food, entry.grams);
    return db
        .insert(logEntries)
        .values({ date: entry.date, meal: entry.meal, foodId: food.id, name: food.name, grams: entry.grams, ...n })
        .returning({ id: logEntries.id })
        .get().id;
}

/** Logs a weighed portion of a cooked batch: its share of the cooked weight. */
export function logBatchPortion(db: Db, entry: { date: string; meal: Meal; batchId: number; grams: number }): number {
    if (!(entry.grams > 0)) throw new RangeError('grams must be more than 0');
    const batch = db.select().from(batches).where(eq(batches.id, entry.batchId)).get();
    if (!batch) throw new RangeError(`batch ${entry.batchId} does not exist`);
    const n = portionByWeight(batch, batch.cookedGrams, entry.grams);
    return db
        .insert(logEntries)
        .values({ date: entry.date, meal: entry.meal, batchId: batch.id, name: batch.name, grams: entry.grams, ...n })
        .returning({ id: logEntries.id })
        .get().id;
}

export function deleteEntry(db: Db, id: number): void {
    db.delete(logEntries).where(eq(logEntries.id, id)).run();
}

export function entriesForDate(db: Db, date: string): LogEntry[] {
    return db.select().from(logEntries).where(eq(logEntries.date, date)).orderBy(asc(logEntries.id)).all();
}

export function totalOf(entries: Pick<LogEntry, keyof Nutrients>[]): Nutrients {
    return entries.reduce<Nutrients>((sum, e) => add(sum, e), ZERO);
}

/** Protein eaten on each logged day from `from` to `to` (both included); days with nothing logged are left out. */
export function proteinByDay(db: Db, from: string, to: string): { date: string; protein: number }[] {
    return db
        .select({ date: logEntries.date, protein: sql<number>`sum(${logEntries.protein})` })
        .from(logEntries)
        .where(and(gte(logEntries.date, from), lte(logEntries.date, to)))
        .groupBy(logEntries.date)
        .orderBy(asc(logEntries.date))
        .all();
}

/** kcal eaten on each logged day from `from` to `to` (both included); days with nothing logged are left out. */
export function kcalByDay(db: Db, from: string, to: string): { date: string; kcal: number }[] {
    return db
        .select({ date: logEntries.date, kcal: sql<number>`sum(${logEntries.kcal})` })
        .from(logEntries)
        .where(and(gte(logEntries.date, from), lte(logEntries.date, to)))
        .groupBy(logEntries.date)
        .orderBy(asc(logEntries.date))
        .all();
}
