/**
 * Trend weight: an exponentially weighted moving average of daily weigh-ins,
 * so water and salt swings of 1–2 kg do not read as fat gained or lost
 * (docs/EVIDENCIA.md §4–5).
 */

export type WeighIn = { date: string; kg: number }; // date as YYYY-MM-DD

/** Weight of each new weigh-in. 0.1 is the usual choice (≈ a 10-day memory). */
export const DEFAULT_SMOOTHING = 0.1;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Trend value for every weigh-in, oldest first. Missing days count: after a gap
 * of n days the new weigh-in weighs as if the trend had decayed n times.
 */
export function trendWeights(weighIns: WeighIn[], smoothing = DEFAULT_SMOOTHING): WeighIn[] {
    if (!(smoothing > 0 && smoothing <= 1)) throw new RangeError('smoothing must be in (0, 1]');
    const sorted = [...weighIns].sort((a, b) => a.date.localeCompare(b.date));
    const result: WeighIn[] = [];
    let trend: number | null = null;
    let lastTime = 0;
    for (const { date, kg } of sorted) {
        if (!(kg > 0)) throw new RangeError(`invalid weight on ${date}`);
        const time = Date.parse(`${date}T00:00:00Z`);
        if (trend === null) {
            trend = kg;
        } else {
            const days = Math.max(1, Math.round((time - lastTime) / DAY_MS));
            const keep = Math.pow(1 - smoothing, days);
            trend = trend * keep + kg * (1 - keep);
        }
        lastTime = time;
        result.push({ date, kg: trend });
    }
    return result;
}

/** Weekly change of the trend over the last `days`, as a fraction of body weight (0.005 = 0.5 %/week). */
export function weeklyRate(trend: WeighIn[], days = 14): number | null {
    if (trend.length < 2) return null;
    const last = trend[trend.length - 1];
    const lastTime = Date.parse(`${last.date}T00:00:00Z`);
    const start = [...trend].reverse().find((p) => (lastTime - Date.parse(`${p.date}T00:00:00Z`)) / DAY_MS >= days);
    if (!start) return null;
    const span = (lastTime - Date.parse(`${start.date}T00:00:00Z`)) / DAY_MS;
    return ((last.kg - start.kg) / start.kg) * (7 / span);
}
