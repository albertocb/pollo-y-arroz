/**
 * Which weigh-ins of other apps, read from Health Connect, come into this one.
 * The trend and the measured maintenance are computed from them, so nothing
 * here may replace a weigh-in of the user's by an older one.
 */
import { addDays, localDate } from '../common/dates';
import type { WeighIn } from './trend';

/** A weight measured at some moment, by any app. */
export type WeightReading = {
    /** Identifier in Health Connect. */
    id: string;
    /** ISO time of the measurement. */
    at: string;
    kg: number;
    /** ISO time it was last corrected; settles two readings of the same moment. */
    modifiedAt?: string;
    /** Written by this app. */
    own: boolean;
};

/** When the weigh-in kept for a day was measured. */
export type WeighInTime = { at: string; modifiedAt?: string };

/** What this app knows about its weigh-ins besides day and weight, by day (YYYY-MM-DD). */
export type WeightMarks = {
    /** When sharing was turned on. Weigh-ins from before have no time: they are taken as measured then. */
    since: string;
    times: Record<string, WeighInTime>;
    /** When the user deleted the weigh-in of a day. */
    deleted: Record<string, string>;
};

/** Health Connect shows what was written up to 30 days before the permission. */
export const SHARED_WEIGHT_DAYS = 30;

/** Smaller differences come from converting units, not from another measurement. */
const SAME_KG = 0.01;
/** The limits of the app's own fields; anything else is someone's mistake. */
const isSensible = (kg: number) => kg >= 30 && kg <= 300;

function isNewer(a: WeighInTime, b: WeighInTime): boolean {
    const byTime = Date.parse(a.at) - Date.parse(b.at);
    if (byTime !== 0) return byTime > 0;
    return Date.parse(a.modifiedAt ?? a.at) > Date.parse(b.modifiedAt ?? b.at);
}

/** Whether the user deleted that day's weigh-in here after this reading: it must not come back. */
export function wasDeleted(reading: WeightReading, deleted: WeightMarks['deleted']): boolean {
    const deletedAt = deleted[localDate(new Date(reading.at))];
    return deletedAt != null && Date.parse(reading.at) <= Date.parse(deletedAt);
}

/** First day whose readings are brought in. */
export const firstSharedDay = (today: string) => addDays(today, -SHARED_WEIGHT_DAYS);

/**
 * The weigh-ins to save so each day holds its last reading, whichever app took
 * it. A day with a weigh-in here only changes for a later reading of another
 * app; this app's own records only fill days that are empty (after installing
 * the app again), as what is saved here may be a later correction.
 */
export function weighInsToSave(input: { readings: WeightReading[]; weighIns: WeighIn[]; marks: WeightMarks; today: string }): (WeighIn & WeighInTime)[] {
    const { readings, weighIns, marks, today } = input;
    const from = firstSharedDay(today);
    const here = new Map(weighIns.map((w) => [w.date, w.kg]));
    const last = new Map<string, WeightReading>();
    for (const reading of readings) {
        if (!isSensible(reading.kg) || Number.isNaN(Date.parse(reading.at))) continue;
        const date = localDate(new Date(reading.at));
        if (date < from || date > today || wasDeleted(reading, marks.deleted)) continue;
        if (reading.own && here.has(date)) continue;
        const current = last.get(date);
        if (!current || isNewer(reading, current)) last.set(date, reading);
    }
    const result: (WeighIn & WeighInTime)[] = [];
    for (const [date, reading] of last) {
        const kg = here.get(date);
        if (kg != null) {
            if (Math.abs(kg - reading.kg) < SAME_KG) continue;
            if (!isNewer(reading, marks.times[date] ?? { at: marks.since })) continue;
        }
        // Without the tail of a unit conversion (176.4 lb = 80.0136… kg).
        result.push({ date, kg: Math.round(reading.kg * 100) / 100, at: reading.at, modifiedAt: reading.modifiedAt });
    }
    return result.sort((a, b) => a.date.localeCompare(b.date));
}
