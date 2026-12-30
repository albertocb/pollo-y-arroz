import { formatNumber } from '../common/numbers';
import type { Nutrients } from '../nutrition/batch';

export type Range = { min: number; max: number };

/** Either end may be missing: "10" alone is 10 to 10. */
export function range(min: number | null | undefined, max: number | null | undefined): Range | null {
    const a = min ?? max;
    const b = max ?? min;
    return a == null || b == null ? null : { min: Math.min(a, b), max: Math.max(a, b) };
}

/** "10", or "8 a 10" with the word given. */
export const rangeText = (r: Range, to: string) => (r.min === r.max ? formatNumber(r.min) : `${formatNumber(r.min)} ${to} ${formatNumber(r.max)}`);

type Timed = { minutesMin: number | null; minutesMax: number | null };

/** The minutes of every stage added up, as if none overlapped; null when none says. */
export function totalMinutes(stages: readonly Timed[]): Range | null {
    const known = stages.map((s) => range(s.minutesMin, s.minutesMax)).filter((r) => r != null);
    return known.length ? { min: known.reduce((n, r) => n + r.min, 0), max: known.reduce((n, r) => n + r.max, 0) } : null;
}

/** One nutrient per serving. More servings are smaller ones, so the range turns round. Kcal to 10, grams to 1. */
export function perServing(total: Nutrients, servings: Range, key: 'kcal' | 'protein' | 'carbs' | 'fat'): Range {
    const step = key === 'kcal' ? 10 : 1;
    const each = (n: number) => Math.round(total[key] / n / step) * step;
    return { min: each(servings.max), max: each(servings.min) };
}

/** An amount that goes after the ingredient, not before it: "pimienta, al gusto". */
export const goesAfter = (measure: string) => /^(al gusto|a gusto|to taste|para |for )/i.test(measure.trim());
