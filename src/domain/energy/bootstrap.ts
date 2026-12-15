/**
 * Starting estimate of energy expenditure, used only until the user's own
 * intake and trend weight can measure it (docs/EVIDENCIA.md §4).
 */

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high' | 'very_high';

/** Multipliers over resting expenditure. A rough convention: hence the range and the re-estimate. */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    high: 1.725,
    very_high: 1.9,
};

/** Mifflin-St Jeor resting expenditure, kcal/day. */
export function mifflinStJeor({ sex, kg, heightCm, age }: { sex: Sex; kg: number; heightCm: number; age: number }): number {
    if (!(kg > 0 && heightCm > 0 && age > 0)) throw new RangeError('weight, height and age must be positive');
    return 10 * kg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

/** Katch-McArdle resting expenditure from lean mass, kcal/day. Needs a body fat estimate. */
export function katchMcArdle({ kg, bodyFatPct }: { kg: number; bodyFatPct: number }): number {
    if (!(kg > 0 && bodyFatPct > 0 && bodyFatPct < 70)) throw new RangeError('invalid weight or body fat');
    return 370 + 21.6 * kg * (1 - bodyFatPct / 100);
}

/** Whole years between a YYYY-MM-DD birth date and `today` (YYYY-MM-DD). */
export function ageOn(birthDate: string, today: string): number {
    const [by, bm, bd] = birthDate.split('-').map(Number);
    const [ty, tm, td] = today.split('-').map(Number);
    return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}
