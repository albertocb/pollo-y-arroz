import { and, asc, eq, getTableColumns, gte, isNull, lte, sql } from 'drizzle-orm';
import { batches, foods, intakeItems, intakes, logEntries } from '../db/schema';
import { localDate, localTime } from '../domain/common/dates';
import { scaleAmounts } from '../domain/intake/intake';
import { add, portionByWeight, scale, ZERO, type Nutrients } from '../domain/nutrition/batch';
import type { Meal } from '../domain/nutrition/meals';
import type { Db } from './types';

/** `density` is the food's, to show in ml what is measured by volume. */
export type LogEntry = typeof logEntries.$inferSelect & { density: number | null };

/**
 * Logs grams of a food; the nutrients are copied so later edits of the food do
 * not rewrite the day. When the food is behind a supplement (a shake), its
 * intake is noted too, whichever screen it was logged from. `fromButton` says
 * it came from the supplement's own button and not as part of a meal.
 */
export function logFood(db: Db, entry: { date: string; meal: Meal; foodId: number; grams: number; time?: string | null; fromButton?: boolean }): number {
    if (!(entry.grams > 0)) throw new RangeError('grams must be more than 0');
    const food = db.select().from(foods).where(eq(foods.id, entry.foodId)).get();
    if (!food) throw new RangeError(`food ${entry.foodId} does not exist`);
    const n = scale(food, entry.grams);
    return db.transaction((tx) => {
        const id = tx
            .insert(logEntries)
            .values({ date: entry.date, meal: entry.meal, foodId: food.id, name: food.name, grams: entry.grams, ...n })
            .returning({ id: logEntries.id })
            .get().id;
        const item = tx
            .select()
            .from(intakeItems)
            .where(and(eq(intakeItems.foodId, food.id), isNull(intakeItems.archivedAt)))
            .get();
        if (item?.foodGrams) {
            const doses = entry.grams / item.foodGrams;
            const time = entry.time !== undefined ? entry.time : entry.date === localDate() ? localTime() : null;
            tx.insert(intakes)
                .values({ date: entry.date, time, itemId: item.id, name: item.name, doses, ...scaleAmounts(item, doses), logEntryId: id, fromButton: entry.fromButton ?? false })
                .run();
        }
        return id;
    });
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
    return db
        .select({ ...getTableColumns(logEntries), density: foods.density })
        .from(logEntries)
        .leftJoin(foods, eq(foods.id, logEntries.foodId))
        .where(eq(logEntries.date, date))
        .orderBy(asc(logEntries.id))
        .all();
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
