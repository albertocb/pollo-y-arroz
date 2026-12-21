import { and, asc, eq, isNull, ne } from 'drizzle-orm';
import { foods, INTAKE_KINDS, intakeItems, intakes, logEntries, profile } from '../db/schema';
import { localDate, localTime } from '../domain/common/dates';
import { CAFFEINE_LIMIT_MG, CAFFEINE_SINGLE_MG, caffeineLevel, caffeineLimit, isDone, NO_AMOUNTS, scaleAmounts, sumAmounts, VITAMIN_D_MAX_UG, waterTarget, type Amounts, type CaffeineLevel } from '../domain/intake/intake';
import { mealForHour } from '../domain/nutrition/meals';
import { deleteEntry, logFood } from './log';
import { pendingMealOf } from './patterns';
import { getProfile } from './profile';
import type { Db } from './types';

export type IntakeKind = (typeof INTAKE_KINDS)[number];
export type IntakeItem = typeof intakeItems.$inferSelect;
export type Intake = typeof intakes.$inferSelect;
export type IntakeItemValues = Partial<Amounts> & { name: string; kind: IntakeKind; dosesPerDay?: number; foodId?: number | null; foodGrams?: number | null };

/** The user's drinks and supplements, in the order they were added. */
export function listIntakeItems(db: Db): IntakeItem[] {
    return db.select().from(intakeItems).where(isNull(intakeItems.archivedAt)).orderBy(asc(intakeItems.id)).all();
}

export function getIntakeItem(db: Db, id: number): IntakeItem | undefined {
    return db.select().from(intakeItems).where(eq(intakeItems.id, id)).get();
}

/** The other item in use that already has this food, if any: a food can only be behind one. */
export function itemWithFood(db: Db, foodId: number, exceptId = 0): IntakeItem | undefined {
    return db
        .select()
        .from(intakeItems)
        .where(and(eq(intakeItems.foodId, foodId), isNull(intakeItems.archivedAt), ne(intakeItems.id, exceptId)))
        .get();
}

/** Adds an item, or changes the one with `id`. What was already taken stays as it was. */
export function saveIntakeItem(db: Db, item: IntakeItemValues, id?: number): number {
    const name = item.name.trim();
    if (!name) throw new RangeError('an item needs a name');
    const amounts: Amounts = { ...NO_AMOUNTS };
    for (const key of Object.keys(NO_AMOUNTS) as (keyof Amounts)[]) {
        const n = item[key] ?? null;
        if (n != null && !(n > 0)) throw new RangeError(`${key} must be more than 0`);
        amounts[key] = n;
    }
    const dosesPerDay = item.dosesPerDay ?? 1;
    if (!Number.isInteger(dosesPerDay) || dosesPerDay < 1) throw new RangeError('at least one dose a day');
    const foodId = item.foodId ?? null;
    const foodGrams = foodId == null ? null : (item.foodGrams ?? null);
    if (foodId != null && !(foodGrams != null && foodGrams > 0)) throw new RangeError('a linked food needs the grams of a dose');
    if (foodId != null && itemWithFood(db, foodId, id)) throw new RangeError('that food is already behind another item');
    const values = { name, kind: item.kind, dosesPerDay, ...amounts, foodId, foodGrams };
    if (id != null) {
        db.update(intakeItems).set(values).where(eq(intakeItems.id, id)).run();
        return id;
    }
    return db.insert(intakeItems).values(values).returning({ id: intakeItems.id }).get().id;
}

/** Takes an item off the buttons; what was taken stays in the diary. */
export function archiveIntakeItem(db: Db, id: number): void {
    db.update(intakeItems).set({ archivedAt: new Date().toISOString() }).where(eq(intakeItems.id, id)).run();
}

type When = { date: string; /** Null when it is not known; left out, now (or unknown on another day). */ time?: string | null };

const timeOf = ({ date, time }: When) => (time !== undefined ? time : date === localDate() ? localTime() : null);

/**
 * Notes a dose (or several) of an item. One with calories goes in the diary
 * as food too, in the meal of that hour, or as the pending meal of the
 * pattern when that meal is only this.
 */
export function takeItem(db: Db, itemId: number, when: When, doses = 1): number {
    if (!(doses > 0)) throw new RangeError('doses must be more than 0');
    const item = getIntakeItem(db, itemId);
    if (!item) throw new RangeError(`item ${itemId} does not exist`);
    const time = timeOf(when);
    if (item.foodId != null && item.foodGrams) {
        const pending = pendingMealOf(db, when.date, item.foodId);
        const meal = pending ?? mealForHour(Number((time ?? localTime()).slice(0, 2)));
        const entryId = logFood(db, { date: when.date, meal, foodId: item.foodId, grams: item.foodGrams * doses, time, fromButton: pending == null });
        return db.select({ id: intakes.id }).from(intakes).where(eq(intakes.logEntryId, entryId)).get()!.id;
    }
    return db
        .insert(intakes)
        .values({ date: when.date, time, itemId, name: item.name, doses, ...scaleAmounts(item, doses), fromButton: true })
        .returning({ id: intakes.id })
        .get().id;
}

/** Notes a glass or a bottle of water. */
export function drinkWater(db: Db, name: string, waterMl: number, when: When): number {
    if (!(waterMl > 0)) throw new RangeError('water must be more than 0');
    return db
        .insert(intakes)
        .values({ date: when.date, time: timeOf(when), name, waterMl, fromButton: true })
        .returning({ id: intakes.id })
        .get().id;
}

export function getIntake(db: Db, id: number): Intake | undefined {
    return db.select().from(intakes).where(eq(intakes.id, id)).get();
}

/** Corrects when it was taken and how much (`times` what it was), with its calories in the diary. */
export function updateIntake(db: Db, id: number, change: { time: string | null; times: number }): void {
    if (!(change.times > 0)) throw new RangeError('times must be more than 0');
    const intake = getIntake(db, id);
    if (!intake) throw new RangeError(`intake ${id} does not exist`);
    const k = change.times;
    db.transaction((tx) => {
        tx.update(intakes)
            .set({ time: change.time, doses: intake.doses * k, ...scaleAmounts(intake, k) })
            .where(eq(intakes.id, id))
            .run();
        if (intake.logEntryId == null || k === 1) return;
        const e = tx.select().from(logEntries).where(eq(logEntries.id, intake.logEntryId)).get()!;
        tx.update(logEntries)
            .set({ grams: e.grams * k, kcal: e.kcal * k, protein: e.protein * k, carbs: e.carbs * k, fat: e.fat * k, fiber: e.fiber * k })
            .where(eq(logEntries.id, e.id))
            .run();
    });
}

/** Deletes an intake and, if it had calories, its entry in the diary. */
export function deleteIntake(db: Db, id: number): void {
    const intake = getIntake(db, id);
    if (!intake) return;
    // The entry takes the intake with it (foreign key).
    if (intake.logEntryId != null) deleteEntry(db, intake.logEntryId);
    else db.delete(intakes).where(eq(intakes.id, id)).run();
}

/** Whether an entry of the diary is also an intake, so deleting it deletes both. */
export function isFromIntake(db: Db, entryId: number): boolean {
    return db.select({ id: intakes.id }).from(intakes).where(eq(intakes.logEntryId, entryId)).get() != null;
}

/** What was taken that day, in order; what has no time goes last. */
export function intakesForDate(db: Db, date: string): Intake[] {
    return db
        .select()
        .from(intakes)
        .where(eq(intakes.date, date))
        .orderBy(asc(intakes.id))
        .all()
        .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || a.id - b.id);
}

export type IntakeDay = {
    water: { ml: number; target: number };
    /** Null when the user neither has a caffeine item nor took any that day. */
    caffeine: { mg: number; limit: number; level: CaffeineLevel; bigDose: boolean } | null;
    caffeineItems: IntakeItem[];
    supplements: { item: IntakeItem; doses: number; done: boolean }[];
    vitaminDHigh: boolean;
};

/** Everything the card on Today shows. */
export function intakeDay(db: Db, date: string): IntakeDay {
    const own = getProfile(db);
    const taken = intakesForDate(db, date);
    const total = sumAmounts(taken);
    const items = listIntakeItems(db);
    const caffeineItems = items.filter((i) => i.kind === 'caffeine');
    const mg = total.caffeineMg ?? 0;
    const limit = caffeineLimit(own?.caffeineLimitMg);
    return {
        water: { ml: total.waterMl ?? 0, target: waterTarget(own?.sex, own?.waterTargetMl) },
        caffeine:
            caffeineItems.length > 0 || mg > 0 ? { mg, limit, level: caffeineLevel(mg, limit), bigDose: taken.some((i) => (i.caffeineMg ?? 0) > CAFFEINE_SINGLE_MG) } : null,
        caffeineItems,
        supplements: items
            .filter((i) => i.kind !== 'caffeine')
            .map((item) => {
                const doses = taken.filter((i) => i.itemId === item.id).reduce((n, i) => n + i.doses, 0);
                return { item, doses, done: isDone(doses, item.dosesPerDay) };
            }),
        vitaminDHigh: (total.vitaminDUg ?? 0) > VITAMIN_D_MAX_UG,
    };
}

/** The user's own water target and caffeine limit; null goes back to the default. */
export function saveIntakeGoals(db: Db, goals: { waterTargetMl: number | null; caffeineLimitMg: number | null }): void {
    if (goals.waterTargetMl != null && !(goals.waterTargetMl > 0)) throw new RangeError('water target must be more than 0');
    if (goals.caffeineLimitMg != null && !(goals.caffeineLimitMg > 0 && goals.caffeineLimitMg <= CAFFEINE_LIMIT_MG)) throw new RangeError('caffeine limit out of range');
    db.insert(profile)
        .values({ id: 1, ...goals })
        .onConflictDoUpdate({ target: profile.id, set: goals })
        .run();
}

/** The name of the food behind an item. */
export function foodNameOf(db: Db, item: Pick<IntakeItem, 'foodId'>): string | null {
    if (item.foodId == null) return null;
    return db.select({ name: foods.name }).from(foods).where(eq(foods.id, item.foodId)).get()?.name ?? null;
}
