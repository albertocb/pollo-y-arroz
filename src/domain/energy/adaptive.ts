/**
 * Maintenance measured from the user's own data: average logged intake
 * against the change of the trend weight (docs/EVIDENCIA.md §4). The formula
 * only gives the starting point; once a week the estimate moves towards what
 * the last 3 weeks of logs and weigh-ins say, by a limited step.
 *
 * Everything is recomputed from the history, nothing is stored: editing an
 * old day or weigh-in corrects the estimate.
 */
import { addDays } from '../common/dates';
import { KCAL_PER_KG } from '../targets/phases';
import { trendWeights, type WeighIn } from './trend';

export type DayIntake = { date: string; kcal: number }; // date as YYYY-MM-DD

/** Days of logs and weigh-ins each recalculation looks at (EVIDENCIA §4: 2–3 weeks). */
export const WINDOW_DAYS = 21;
/** Logged days needed in the window: with fewer, the average says too little. */
export const MIN_LOGGED_DAYS = 14;
/** Weigh-ins needed in the window, so the trend follows the scale and not one reading. */
export const MIN_WEIGH_INS = 8;
/** The trend at each end of the window must come from a weigh-in this close. */
const MAX_ENDPOINT_GAP_DAYS = 3;
/** Largest change of the estimate from one week to the next, kcal/day. */
export const MAX_WEEKLY_STEP = 150;
/** A day with less than this share of the estimate logged is taken as half logged and left out. */
export const INCOMPLETE_DAY_SHARE = 0.4;
/** Bounds on a measured value, as multiples of resting expenditure: beyond them the logs are wrong, not the body. */
const MIN_OVER_RESTING = 1;
const MAX_OVER_RESTING = 2.5;
/** Day of the week the estimate is recalculated (1 = Monday), with the 3 weeks up to Sunday. */
const RECALC_WEEKDAY = 1;

export type WindowCheck = {
    from: string;
    to: string;
    loggedDays: number;
    /** Days with nothing logged since logging began: they do not count as zero, they are left out. */
    missingDays: number;
    /** Days with so little logged that they look half logged: left out too. */
    incompleteDays: number;
    /** Days the user marked as incomplete: left out whatever they hold. */
    markedDays: number;
    weighIns: number;
    /** Enough logged days and weigh-ins to measure maintenance. */
    enough: boolean;
    /** Maintenance this window measures, kcal/day, before limiting the step. Null when not enough. */
    measured: number | null;
    averageIntake: number | null;
};

export type AdaptiveMaintenance = {
    /** kcal/day: the formula until there is data, then the measured estimate. */
    kcal: number;
    source: 'formula' | 'data';
    formula: number;
    /** Weekly recalculations that moved the estimate. */
    updates: number;
    /** Date of the last recalculation that used data, or null. */
    lastUpdate: string | null;
    /** The 3 weeks up to yesterday: what the next recalculation will see so far. */
    recent: WindowCheck;
    /** Date of the next weekly recalculation. */
    nextUpdate: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Trend point closest to the start of the window: the day before it, else its first days. */
function startPoint(trend: WeighIn[], from: string): WeighIn | null {
    const before = [...trend].reverse().find((p) => p.date < from);
    if (before && dayNumber(from) - dayNumber(before.date) <= 1 + MAX_ENDPOINT_GAP_DAYS) return before;
    const inside = trend.find((p) => p.date >= from);
    return inside && dayNumber(inside.date) - dayNumber(from) <= MAX_ENDPOINT_GAP_DAYS ? inside : null;
}

/** Trend at the end of the window: its last weigh-in on or before `to`, if close enough. */
function endPoint(trend: WeighIn[], to: string): WeighIn | null {
    const last = [...trend].reverse().find((p) => p.date <= to);
    return last && dayNumber(to) - dayNumber(last.date) <= MAX_ENDPOINT_GAP_DAYS ? last : null;
}

/**
 * Looks at the `WINDOW_DAYS` days ending on `to` and measures maintenance:
 * average intake of the logged days minus the energy of the trend change.
 * `current` is the estimate in use, to recognise half-logged days. Days
 * before `since` (the first logged day) are not counted as missing; days in
 * `marked` were marked incomplete by the user and are left out.
 */
export function checkWindow(
    intake: Map<string, number>,
    trend: WeighIn[],
    weighIns: WeighIn[],
    to: string,
    current: number,
    since: string | null,
    marked: Set<string> = new Set(),
): WindowCheck {
    const from = addDays(to, -(WINDOW_DAYS - 1));
    let logged = 0;
    let missing = 0;
    let incomplete = 0;
    let markedCount = 0;
    let sum = 0;
    for (let i = 0; i < WINDOW_DAYS; i++) {
        const date = addDays(from, i);
        if (marked.has(date)) {
            markedCount++;
            continue;
        }
        if (since == null || date < since) continue;
        const kcal = intake.get(date);
        if (kcal == null || kcal <= 0) missing++;
        else if (kcal < INCOMPLETE_DAY_SHARE * current) incomplete++;
        else {
            logged++;
            sum += kcal;
        }
    }
    const weighed = weighIns.filter((w) => w.date >= from && w.date <= to).length;
    // Trend change from the start of the window to its end, per day between the two points.
    const start = startPoint(trend, from);
    const end = endPoint(trend, to);
    const span = start && end ? dayNumber(end.date) - dayNumber(start.date) : 0;
    const enough = logged >= MIN_LOGGED_DAYS && weighed >= MIN_WEIGH_INS && span >= WINDOW_DAYS - 2 * MAX_ENDPOINT_GAP_DAYS;
    const averageIntake = logged ? sum / logged : null;
    const measured = enough ? averageIntake! - ((end!.kg - start!.kg) * KCAL_PER_KG) / span : null;
    return { from, to, loggedDays: logged, missingDays: missing, incompleteDays: incomplete, markedDays: markedCount, weighIns: weighed, enough, measured, averageIntake };
}

/**
 * Maintenance for `today`. Starts at `formula` and, every Monday since the
 * first data, moves towards what the previous 3 weeks measured, at most
 * `MAX_WEEKLY_STEP` kcal. A week without enough data keeps the estimate.
 * `intake` holds whole days only (today is still being logged).
 */
export function adaptiveMaintenance(input: {
    intake: DayIntake[];
    weighIns: WeighIn[];
    today: string;
    formula: number;
    resting: number;
    /** Days the user marked as incomplete. */
    incompleteDays?: string[];
}): AdaptiveMaintenance {
    const { today, formula, resting } = input;
    const intake = new Map(input.intake.filter((d) => d.date < today).map((d) => [d.date, d.kcal]));
    const weighIns = input.weighIns.filter((w) => w.date <= today);
    const trend = trendWeights(weighIns);
    const marked = new Set(input.incompleteDays ?? []);

    let kcal = formula;
    let updates = 0;
    let lastUpdate: string | null = null;

    const dates = [...intake.keys(), ...weighIns.map((w) => w.date)].sort();
    const firstLogged = [...intake.keys()].sort()[0] ?? null;
    if (dates.length) {
        // First Monday whose 3 weeks could all hold data.
        let checkpoint = addDays(dates[0], WINDOW_DAYS);
        while (weekday(checkpoint) !== RECALC_WEEKDAY) checkpoint = addDays(checkpoint, 1);
        for (; checkpoint <= today; checkpoint = addDays(checkpoint, 7)) {
            const window = checkWindow(intake, trend, weighIns, addDays(checkpoint, -1), kcal, firstLogged, marked);
            if (window.measured == null) continue;
            const target = clamp(window.measured, resting * MIN_OVER_RESTING, resting * MAX_OVER_RESTING);
            kcal += clamp(target - kcal, -MAX_WEEKLY_STEP, MAX_WEEKLY_STEP);
            updates++;
            lastUpdate = checkpoint;
        }
    }

    let nextUpdate = addDays(today, 1);
    while (weekday(nextUpdate) !== RECALC_WEEKDAY) nextUpdate = addDays(nextUpdate, 1);

    return {
        kcal,
        source: updates > 0 ? 'data' : 'formula',
        formula,
        updates,
        lastUpdate,
        recent: checkWindow(intake, trend, weighIns, addDays(today, -1), kcal, firstLogged, marked),
        nextUpdate,
    };
}
