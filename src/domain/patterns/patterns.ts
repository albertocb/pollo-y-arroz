import { addDays } from '../common/dates';
import { MEALS, type Meal } from '../nutrition/meals';

/** Monday to Friday follow one pattern; Saturday and Sunday another. */
export type DayKind = 'weekday' | 'weekend';
export const DAY_KINDS: DayKind[] = ['weekday', 'weekend'];

export type Slot = { meal: Meal; time: string; label: string | null; enabled: boolean };

/** Usual Spanish meal times, used until the user sets their own. */
export const DEFAULT_TIMES: Record<Meal, string> = { breakfast: '08:30', lunch: '14:30', snack: '18:00', dinner: '21:30' };

/** How long after a slot's time its reminder comes, if it is still empty. */
export const REMINDER_DELAY_MINUTES = 30;

/** How many days ahead reminders are scheduled; they are rescheduled every time the app opens or the log changes. */
export const REMINDER_DAYS = 7;

function weekday(date: string): number {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).getDay(); // 0 Sunday … 6 Saturday
}

export function dayKind(date: string): DayKind {
    const day = weekday(date);
    return day === 0 || day === 6 ? 'weekend' : 'weekday';
}

/** Monday to Sunday of the week `date` is in. */
export function weekOf(date: string): string[] {
    const monday = addDays(date, -((weekday(date) + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** "8:5", "08:05" or "0805" read as "08:05"; null if it is not a time of day. */
export function parseTime(text: string): string | null {
    const match = /^\s*(\d{1,2})\s*[:.,h]?\s*(\d{2})\s*$/.exec(text);
    if (!match) return null;
    const [h, m] = [Number(match[1]), Number(match[2])];
    if (h > 23 || m > 59) return null;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function minutesOf(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
}

/** The slots of a pattern, with default times for those not saved yet, in the order of the day. */
export function withDefaults(saved: Partial<Record<Meal, Slot>>): Slot[] {
    return MEALS.map((meal) => saved[meal] ?? { meal, time: DEFAULT_TIMES[meal], label: null, enabled: true }).sort((a, b) => minutesOf(a.time) - minutesOf(b.time));
}

/**
 * What a slot looks like on a day:
 * - `logged`: something was confirmed for that meal.
 * - `skipped`: the user said they did not have it.
 * - `pending`: it is in the pattern and nothing is logged yet.
 * - `extra`: logged although the pattern has nothing there (a meal out, a snack).
 * - `none`: not in the pattern and nothing logged.
 */
export type SlotState = 'logged' | 'skipped' | 'pending' | 'extra' | 'none';

/** A slot is in the pattern when it is on and has foods to suggest. */
export function slotState({ inPattern, logged, skipped }: { inPattern: boolean; logged: boolean; skipped: boolean }): SlotState {
    if (logged) return inPattern ? 'logged' : 'extra';
    if (skipped) return 'skipped';
    return inPattern ? 'pending' : 'none';
}

/** Local date and time of a slot on a day. */
export function slotDate(date: string, time: string, delayMinutes = 0): Date {
    const [y, m, d] = date.split('-').map(Number);
    const [h, min] = time.split(':').map(Number);
    return new Date(y, m - 1, d, h, min + delayMinutes);
}

export type Reminder = { date: string; meal: Meal; at: Date; label: string | null };

/**
 * The reminders to schedule from `now`: one per slot in the pattern, a while
 * after its time, on each of the next days where it is still empty.
 */
export function reminderPlan({
    now,
    today,
    slots,
    done,
    days = REMINDER_DAYS,
}: {
    now: Date;
    today: string;
    /** The slots in each pattern that are on and have foods. */
    slots: Record<DayKind, Slot[]>;
    /** "date|meal" of each slot already logged or skipped. */
    done: Set<string>;
    days?: number;
}): Reminder[] {
    const plan: Reminder[] = [];
    for (let i = 0; i < days; i++) {
        const date = addDays(today, i);
        for (const slot of slots[dayKind(date)]) {
            if (!slot.enabled || done.has(`${date}|${slot.meal}`)) continue;
            const at = slotDate(date, slot.time, REMINDER_DELAY_MINUTES);
            if (at > now) plan.push({ date, meal: slot.meal, at, label: slot.label });
        }
    }
    return plan.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** A pattern item as saved: a plain food, or a batch with the recipe it came from. */
export type PatternSource = { foodId: number | null; batchId: number | null; recipeId: number | null };
export type ActiveBatch = { id: number; recipeId: number | null; leftGrams: number };

/**
 * Where a pattern item comes from today. A food is itself. A batch is the same
 * one while it has food left; once it runs out, the newest batch of the same
 * recipe that has some left; with none, the item cannot be filled in.
 */
export function resolveSource(item: PatternSource, active: ActiveBatch[]): { foodId: number } | { batchId: number } | null {
    if (item.foodId != null) return { foodId: item.foodId };
    const same = active.find((b) => b.id === item.batchId && b.leftGrams > 0);
    if (same) return { batchId: same.id };
    if (item.recipeId == null) return null;
    // `active` comes newest first.
    const sibling = active.find((b) => b.recipeId === item.recipeId && b.leftGrams > 0);
    return sibling ? { batchId: sibling.id } : null;
}

/** Whether a slot counts on `date`: it is in the pattern and the pattern already existed that day. */
export function countsOn(date: string, slot: { inPattern: boolean; since: string | null }): boolean {
    return slot.inPattern && (slot.since == null || date >= slot.since);
}

export type Unclosed = { date: string; meal: Meal };

/**
 * The days before today with meals of the pattern left open (neither
 * confirmed nor marked as not had), newest first. Only a reminder: nothing
 * is blocked, because a number typed just to get past a block is worse than
 * a gap the maintenance estimate can leave out.
 */
export function unclosedDays(open: Unclosed[]): { date: string; meals: Meal[] }[] {
    const byDate = new Map<string, Meal[]>();
    for (const o of open) byDate.set(o.date, [...(byDate.get(o.date) ?? []), o.meal]);
    return [...byDate.entries()].sort(([a], [b]) => (a < b ? 1 : -1)).map(([date, meals]) => ({ date, meals }));
}

/** How many days back open meals are looked for. */
export const UNCLOSED_DAYS = 7;
