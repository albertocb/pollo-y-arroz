/**
 * Splits the week's kcal between training and rest days (docs/EVIDENCIA.md
 * §11). The weekly average stays the daily target: measured maintenance
 * already includes the training, so adding kcal for it would count it twice.
 */
import { weekOf } from '../patterns/patterns';

/** Difference between a training and a rest day, as a share of the daily target (practical judgement). */
export const TRAINING_REST_SHARE = 0.15;

/** A day said to be training or rest, and the day it was said. */
export type DayMark = { date: string; setOn: string; training: boolean };

/** `training` is null on the days before the split began: they had the plain target, whatever they were. */
export type SplitDay = { date: string; training: boolean | null; kcal: number };

export type WeekSplit = {
    /** Monday to Sunday. */
    days: SplitDay[];
    today: SplitDay;
    /** The daily target the week averages. */
    average: number;
    /**
     * Why the days left are all the same, or null when they differ:
     * - `last_day`: only today is left, with nothing to move to other days.
     * - `same_kind`: they are all training or all rest.
     * - `floor`: a rest day cannot go any lower.
     */
    flat: 'last_day' | 'same_kind' | 'floor' | null;
};

/** ISO weekdays (1 Monday … 7 Sunday) from their saved digits. */
export function parseWeekdays(saved: string | null | undefined): number[] {
    return [...new Set((saved ?? '').replace(/[^1-7]/g, ''))].map(Number).sort();
}

/** Whether `date` is a training day as known on `asOf`: the latest mark by then, else the usual weekdays. */
export function isTraining(date: string, asOf: string, weekdays: number[], marks: DayMark[]): boolean {
    let latest: DayMark | null = null;
    for (const m of marks) if (m.date === date && m.setOn <= asOf && (!latest || m.setOn > latest.setOn)) latest = m;
    return latest ? latest.training : weekdays.includes(weekOf(date).indexOf(date) + 1);
}

/**
 * The target of each day of the week of `today`. Goes day by day from Monday:
 * each one shares what the week still has among the days left, as known that
 * day. Days gone by keep the target they had, and what counts is that target,
 * never what was eaten: the app must not push to make up for a big or small day.
 */
export function splitWeek(input: {
    today: string;
    weekdays: number[];
    marks: DayMark[];
    /** The split began this day: earlier ones had the plain target. */
    since: string;
    kcal: number;
    floor: number;
}): WeekSplit {
    const { today, weekdays, marks, since, kcal, floor } = input;
    const week = weekOf(today);
    const days: SplitDay[] = [];
    let left = kcal * 7;
    let flat: WeekSplit['flat'] = null;
    for (const [i, date] of week.entries()) {
        if (date > today) break;
        if (date < since) {
            days.push({ date, training: null, kcal });
            left -= kcal;
            continue;
        }
        const ahead = week.slice(i).map((d) => ({ date: d, training: isTraining(d, date, weekdays, marks) }));
        const training = ahead.filter((d) => d.training).length;
        const mean = left / ahead.length;
        const wanted = kcal * TRAINING_REST_SHARE;
        // The rest day gives (gap × training ÷ days): no more than what keeps it above the floor.
        const gap = training > 0 ? Math.min(wanted, (Math.max(0, mean - floor) * ahead.length) / training) : wanted;
        const split = ahead.map((d) => ({ ...d, kcal: d.training ? mean + (gap * (ahead.length - training)) / ahead.length : mean - (gap * training) / ahead.length }));
        if (date === today) {
            days.push(...split);
            if (ahead.length === 1) flat = 'last_day';
            else if (training === 0 || training === ahead.length) flat = 'same_kind';
            else if (gap < 10) flat = 'floor';
        } else {
            days.push(split[0]);
            left -= split[0].kcal;
        }
    }
    return { days, today: days.find((d) => d.date === today)!, average: kcal, flat };
}
