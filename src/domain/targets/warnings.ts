/**
 * Warnings that protect muscle while losing fat (docs/EVIDENCIA.md §2–3, §7).
 * Losing weight without losing any muscle is not guaranteed: these flag the
 * two things that make the loss worse.
 */

/** Losing more than this % of body weight per week costs more lean mass (Garthe 2011; Helms 2014). */
export const FAST_LOSS_PCT_PER_WEEK = 1;
/** Below this many g of protein per kg the gains plateau is not reached (Morton 2018). */
export const PROTEIN_FLOOR_PER_KG = 1.6;
/** Logged days needed before judging protein, so one odd day does not warn. */
export const MIN_DAYS_FOR_PROTEIN = 3;

/** `weeklyRate` is a fraction (−0.012 = −1.2 %/week), as trend.weeklyRate returns. */
export function isLosingTooFast(weeklyRate: number | null): boolean {
    return weeklyRate != null && weeklyRate * 100 < -FAST_LOSS_PCT_PER_WEEK;
}

/**
 * Average daily protein over the logged days, or null when there are too few.
 * Pass whole days only: today is still being logged.
 */
export function averageDailyProtein(days: { protein: number }[]): number | null {
    if (days.length < MIN_DAYS_FOR_PROTEIN) return null;
    return days.reduce((sum, d) => sum + d.protein, 0) / days.length;
}

export function isProteinShort(averageProtein: number | null, kg: number): boolean {
    return averageProtein != null && averageProtein < PROTEIN_FLOOR_PER_KG * kg;
}
