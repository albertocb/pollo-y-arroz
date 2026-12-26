import { and, asc, eq, getTableColumns, gte, inArray, isNull, lte } from 'drizzle-orm';
import { batches, foods, intakes, logEntries, patternItems, patternSlots, skippedSlots } from '../db/schema';
import { addDays, localDate } from '../domain/common/dates';
import { portionByWeight, scale, type Nutrients } from '../domain/nutrition/batch';
import { MEALS, type Meal } from '../domain/nutrition/meals';
import { countsOn, dayKind, DAY_KINDS, parseTime, resolveSource, slotState, UNCLOSED_DAYS, unclosedDays, weekOf, withDefaults, type DayKind, type Slot, type SlotState } from '../domain/patterns/patterns';
import { listActiveBatches } from './batches';
import { logBatchPortion, logFood } from './log';
import type { Db } from './types';

/** `density` is the food's, for what is measured by volume. */
export type PatternItem = typeof patternItems.$inferSelect & { density: number | null };
export type PatternSlot = Slot & { items: PatternItem[]; since: string | null };

/** The slots of a pattern in the order of the day, each with what it usually holds. */
export function getPattern(db: Db, kind: DayKind): PatternSlot[] {
    const saved = db.select().from(patternSlots).where(eq(patternSlots.kind, kind)).all();
    const items = db
        .select({ ...getTableColumns(patternItems), density: foods.density })
        .from(patternItems)
        .leftJoin(foods, eq(foods.id, patternItems.foodId))
        .where(eq(patternItems.kind, kind))
        .orderBy(asc(patternItems.id))
        .all();
    const byMeal = Object.fromEntries(saved.map((s) => [s.meal, { meal: s.meal, time: s.time, label: s.label, enabled: s.enabled }]));
    return withDefaults(byMeal).map((slot) => {
        const own = items.filter((i) => i.meal === slot.meal);
        const dates = own.map((i) => i.since).filter((d): d is string => d != null);
        return { ...slot, items: own, since: dates.length ? dates.sort()[0] : null };
    });
}

/** A slot is in the pattern when it is on and has foods to suggest. */
export const inPattern = (slot: PatternSlot) => slot.enabled && slot.items.length > 0;

/** Whether the slot is expected on `date` (in the pattern, and the pattern existed by then). */
const expectedOn = (slot: PatternSlot, date: string) => countsOn(date, { inPattern: inPattern(slot), since: slot.since });

export function saveSlot(db: Db, kind: DayKind, slot: Slot): void {
    const time = parseTime(slot.time);
    if (!time) throw new RangeError(`not a time of day: ${slot.time}`);
    const values = { time, label: slot.label?.trim() || null, enabled: slot.enabled };
    db.insert(patternSlots)
        .values({ kind, meal: slot.meal, ...values })
        .onConflictDoUpdate({ target: [patternSlots.kind, patternSlots.meal], set: values })
        .run();
}

export function deletePatternItem(db: Db, id: number): void {
    db.delete(patternItems).where(eq(patternItems.id, id)).run();
}

export function setPatternItemGrams(db: Db, id: number, grams: number): void {
    if (!(grams > 0)) throw new RangeError('grams must be more than 0');
    db.update(patternItems).set({ grams }).where(eq(patternItems.id, id)).run();
}

/** Makes what was logged for `meal` on `date` the usual content of that slot in the pattern of `kind`. */
export function saveMealAsPattern(db: Db, date: string, meal: Meal, kind: DayKind = dayKind(date), today: string = localDate()): number {
    const entries = db
        .select({ foodId: logEntries.foodId, batchId: logEntries.batchId, recipeId: batches.recipeId, name: logEntries.name, grams: logEntries.grams })
        .from(logEntries)
        .leftJoin(batches, eq(batches.id, logEntries.batchId))
        .where(and(eq(logEntries.date, date), eq(logEntries.meal, meal)))
        .orderBy(asc(logEntries.id))
        .all()
        // An entry whose food or batch was deleted cannot be suggested again.
        .filter((e) => e.foodId != null || e.batchId != null);
    db.transaction((tx) => {
        tx.delete(patternItems)
            .where(and(eq(patternItems.kind, kind), eq(patternItems.meal, meal)))
            .run();
        if (entries.length > 0) tx.insert(patternItems).values(entries.map((e) => ({ kind, meal, ...e, since: today }))).run();
    });
    return entries.length;
}

/** Makes the whole day the pattern of its kind (or of `kind`): meals with nothing logged are emptied. */
export function saveDayAsPattern(db: Db, date: string, kind: DayKind = dayKind(date), today: string = localDate()): void {
    db.transaction((tx) => {
        for (const meal of MEALS) saveMealAsPattern(tx as unknown as Db, date, meal, kind, today);
    });
}

/** One line of a meal about to be confirmed: what the pattern suggests, ready to be corrected. */
export type DraftLine = {
    key: string;
    name: string;
    grams: number;
    /** The food's, when it is measured by volume. */
    density: number | null;
    /** Where it is logged from; null when the batch ran out and no newer batch of the recipe has food left. */
    source: { foodId: number } | { batchId: number } | null;
    /** Nutrients of 1 g, to preview any amount typed. */
    perGram: Nutrients | null;
    /** Already taken that day with its supplement button: left out unless the user puts it back. */
    alreadyTaken: boolean;
};

/** What the pattern of that day suggests for a meal. Nothing is logged here. */
export function suggestMeal(db: Db, date: string, meal: Meal): DraftLine[] {
    const kind = dayKind(date);
    const items = db
        .select()
        .from(patternItems)
        .where(and(eq(patternItems.kind, kind), eq(patternItems.meal, meal)))
        .orderBy(asc(patternItems.id))
        .all();
    const active = listActiveBatches(db);
    const taken = new Set(
        db
            .select({ foodId: logEntries.foodId })
            .from(intakes)
            .innerJoin(logEntries, eq(logEntries.id, intakes.logEntryId))
            .where(and(eq(intakes.date, date), eq(intakes.fromButton, true)))
            .all()
            .map((r) => r.foodId),
    );
    return items.map((item) => {
        const source = resolveSource(item, active);
        let perGram: Nutrients | null = null;
        let name = item.name;
        let density: number | null = null;
        if (source && 'foodId' in source) {
            const food = db.select().from(foods).where(eq(foods.id, source.foodId)).get();
            if (food) {
                perGram = scale(food, 1);
                name = food.name;
                density = food.density;
            }
        } else if (source) {
            const batch = active.find((b) => b.id === source.batchId)!;
            perGram = portionByWeight(batch, batch.cookedGrams, 1);
            name = batch.name;
        }
        return { key: String(item.id), name, grams: item.grams, density, source: perGram ? source : null, perGram, alreadyTaken: item.foodId != null && taken.has(item.foodId) };
    });
}

/**
 * Logs a meal the user went through and confirmed, with the amounts they
 * left or typed. All lines or none; it also clears a "did not have it" mark.
 */
export function confirmMeal(db: Db, date: string, meal: Meal, lines: { source: { foodId: number } | { batchId: number }; grams: number }[]): void {
    if (lines.length === 0) throw new RangeError('nothing to log');
    for (const l of lines) if (!(l.grams > 0)) throw new RangeError('grams must be more than 0');
    db.transaction((tx) => {
        const t = tx as unknown as Db;
        for (const l of lines) {
            if ('foodId' in l.source) logFood(t, { date, meal, foodId: l.source.foodId, grams: l.grams });
            else logBatchPortion(t, { date, meal, batchId: l.source.batchId, grams: l.grams });
        }
        tx.delete(skippedSlots)
            .where(and(eq(skippedSlots.date, date), eq(skippedSlots.meal, meal)))
            .run();
    });
}

/**
 * The meal still pending that day that is only this food ("Batido
 * post-entreno"): taking it with its button is having that meal.
 */
export function pendingMealOf(db: Db, date: string, foodId: number): Meal | null {
    const done = doneSlots(db, date, date);
    const slot = getPattern(db, dayKind(date)).find((s) => inPattern(s) && !done.has(`${date}|${s.meal}`) && s.items.every((i) => i.foodId === foodId));
    return slot?.meal ?? null;
}

/** Marks a slot as not had that day (or clears the mark). */
export function setSkipped(db: Db, date: string, meal: Meal, skipped: boolean): void {
    if (skipped) db.insert(skippedSlots).values({ date, meal }).onConflictDoNothing().run();
    else
        db.delete(skippedSlots)
            .where(and(eq(skippedSlots.date, date), eq(skippedSlots.meal, meal)))
            .run();
}

/**
 * Meals with something logged. A supplement taken with its own button does
 * not count: a mid-morning shake is not having had breakfast.
 */
function loggedMeals(db: Db, from: string, to: string): { date: string; meal: Meal }[] {
    return db
        .selectDistinct({ date: logEntries.date, meal: logEntries.meal })
        .from(logEntries)
        .leftJoin(intakes, and(eq(intakes.logEntryId, logEntries.id), eq(intakes.fromButton, true)))
        .where(and(gte(logEntries.date, from), lte(logEntries.date, to), isNull(intakes.id)))
        .all();
}

/** "date|meal" of each slot that has something logged or was skipped, from `from` to `to`. */
export function doneSlots(db: Db, from: string, to: string): Set<string> {
    const logged = loggedMeals(db, from, to);
    const skipped = db
        .select()
        .from(skippedSlots)
        .where(and(gte(skippedSlots.date, from), lte(skippedSlots.date, to)))
        .all();
    return new Set([...logged, ...skipped].map((r) => `${r.date}|${r.meal}`));
}

export type WeekRow = { meal: Meal; label: string | null; states: SlotState[] };
export type Week = { days: string[]; rows: WeekRow[] };

/** Monday to Sunday of the week of `date` (today): the state of each meal on each day. Days to come are never pending. */
export function weekStates(db: Db, date: string): Week {
    const days = weekOf(date);
    const [from, to] = [days[0], days[6]];
    const logged = new Set(loggedMeals(db, from, to).map((r) => `${r.date}|${r.meal}`));
    const skipped = new Set(
        db
            .select()
            .from(skippedSlots)
            .where(and(gte(skippedSlots.date, from), lte(skippedSlots.date, to)))
            .all()
            .map((r) => `${r.date}|${r.meal}`),
    );
    const patterns: Record<DayKind, PatternSlot[]> = { weekday: getPattern(db, 'weekday'), weekend: getPattern(db, 'weekend') };
    const named = (kind: DayKind, meal: Meal) => patterns[kind].find((s) => s.meal === meal)?.label ?? null;
    const other: DayKind = dayKind(date) === 'weekday' ? 'weekend' : 'weekday';
    const rows = MEALS.map((meal) => ({
        meal,
        label: named(dayKind(date), meal) ?? named(other, meal),
        states: days.map((d) => {
            const slot = patterns[dayKind(d)].find((s) => s.meal === meal)!;
            return slotState({ inPattern: d <= date && expectedOn(slot, d), logged: logged.has(`${d}|${meal}`), skipped: skipped.has(`${d}|${meal}`) });
        }),
    }));
    // A meal that is never in a pattern nor logged this week takes no room.
    return { days, rows: rows.filter((r) => r.states.some((s) => s !== 'none')) };
}

/** What reminders need: the slots in each pattern and what is already done in the coming days. */
export function reminderInputs(db: Db, today: string, days: number): { slots: Record<DayKind, Slot[]>; done: Set<string> } {
    const slots: Record<DayKind, Slot[]> = { weekday: getPattern(db, 'weekday').filter(inPattern), weekend: getPattern(db, 'weekend').filter(inPattern) };
    return { slots, done: doneSlots(db, today, addDays(today, days - 1)) };
}

/** Whether any pattern has something to suggest. */
export function hasAnyPattern(db: Db): boolean {
    return db.select({ id: patternItems.id }).from(patternItems).where(inArray(patternItems.kind, DAY_KINDS)).limit(1).all().length > 0;
}

/**
 * Days before today, in the last week, with meals of the pattern still open:
 * not confirmed and not marked as not had. Newest first.
 */
export function unclosedMeals(db: Db, today: string, days = UNCLOSED_DAYS): { date: string; meals: Meal[] }[] {
    const from = addDays(today, -days);
    const yesterday = addDays(today, -1);
    const done = doneSlots(db, from, yesterday);
    const patterns: Record<DayKind, PatternSlot[]> = { weekday: getPattern(db, 'weekday'), weekend: getPattern(db, 'weekend') };
    const open = [];
    for (let date = from; date <= yesterday; date = addDays(date, 1)) {
        for (const slot of patterns[dayKind(date)]) if (expectedOn(slot, date) && !done.has(`${date}|${slot.meal}`)) open.push({ date, meal: slot.meal });
    }
    return unclosedDays(open);
}
