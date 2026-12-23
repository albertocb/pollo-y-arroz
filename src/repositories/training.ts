import { and, gte, inArray, lte } from 'drizzle-orm';
import { dayMarks } from '../db/schema';
import { weekOf } from '../domain/patterns/patterns';
import { isTraining, parseWeekdays, type DayMark } from '../domain/targets/trainingSplit';
import { getProfile, saveProfile } from './profile';
import type { Db } from './types';

export type TrainingPlan = {
    /** The day the split was turned on; null while it is off. */
    since: string | null;
    /** Usual training days, 1 Monday … 7 Sunday. */
    weekdays: number[];
};

export function getTrainingPlan(db: Db): TrainingPlan {
    const profile = getProfile(db);
    return { since: profile?.trainingSince ?? null, weekdays: parseWeekdays(profile?.trainingWeekdays) };
}

/** What was said about the days of the week of `date`. */
export function weekMarks(db: Db, date: string): DayMark[] {
    const week = weekOf(date);
    return db
        .select()
        .from(dayMarks)
        .where(and(gte(dayMarks.date, week[0]), lte(dayMarks.date, week[6])))
        .all();
}

function mark(db: Db, values: DayMark): void {
    db.insert(dayMarks)
        .values(values)
        .onConflictDoUpdate({ target: [dayMarks.date, dayMarks.setOn], set: { training: values.training } })
        .run();
}

/** Turns the split on from today, or off. The usual days are kept for the next time. */
export function setTrainingSplit(db: Db, on: boolean, today: string): void {
    if (on === (getTrainingPlan(db).since != null)) return;
    db.transaction((tx) => {
        const d = tx as unknown as Db;
        // It starts from the usual days, without marks of an earlier time.
        if (on) tx.delete(dayMarks).where(inArray(dayMarks.date, weekOf(today))).run();
        saveProfile(d, { trainingSince: on ? today : null });
    });
}

/**
 * Changes the usual training days, from today. The days of this week gone by
 * keep what they were; the ones left follow the new days, over any mark.
 */
export function setTrainingWeekdays(db: Db, weekdays: number[], today: string): void {
    const plan = getTrainingPlan(db);
    db.transaction((tx) => {
        const d = tx as unknown as Db;
        if (plan.since) {
            const week = weekOf(today);
            const marks = weekMarks(d, today);
            for (const [i, date] of week.entries()) {
                // What the old days said, written down as known since before the week.
                if (!marks.some((m) => m.date === date && m.setOn <= week[0])) mark(d, { date, setOn: week[0], training: plan.weekdays.includes(i + 1) });
            }
            for (const [i, date] of week.entries()) if (date >= today) mark(d, { date, setOn: today, training: weekdays.includes(i + 1) });
        }
        saveProfile(d, { trainingWeekdays: [...new Set(weekdays)].sort().join('') });
    });
}

/** Says that a day of this week, today or later, is a training or a rest day. */
export function setDayTraining(db: Db, date: string, training: boolean, today: string): void {
    if (date < today || !weekOf(today).includes(date)) throw new RangeError(`not a day left of this week: ${date}`);
    if (isTraining(date, today, getTrainingPlan(db).weekdays, weekMarks(db, today)) !== training) mark(db, { date, setOn: today, training });
}
