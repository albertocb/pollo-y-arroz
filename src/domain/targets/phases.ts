/**
 * Phases and their rates of weight change, in % of body weight per week
 * (docs/EVIDENCIA.md §1–2). The kcal target is derived from the rate, never
 * set by hand.
 */

export type Phase = 'bulk' | 'maintain' | 'cut';

export type PhaseRates = {
    /** Signed % per week offered to pick from: positive gains, negative loses. */
    options: number[];
    default: number;
    /** Recommended band; outside it the app warns (EVIDENCIA §7). */
    min: number;
    max: number;
};

export const PHASE_RATES: Record<Phase, PhaseRates> = {
    // Iraki et al. 2019: 0.25–0.5 %/week for beginners and intermediates; less for advanced.
    bulk: { options: [0.1, 0.25, 0.5], default: 0.25, min: 0.1, max: 0.5 },
    maintain: { options: [0], default: 0, min: 0, max: 0 },
    // Helms, Aragon and Fitschen 2014: 0.5–1 %/week, 0.5–0.7 by default.
    cut: { options: [-0.5, -0.7, -1], default: -0.5, min: -1, max: -0.5 },
};

/** Rough energy content of 1 kg of body weight change (EVIDENCIA §4: crude, so ranges are shown). */
export const KCAL_PER_KG = 7700;

/** Daily kcal above (positive) or below (negative) maintenance for a weekly rate. */
export function dailyAdjustment(ratePctPerWeek: number, kg: number): number {
    return ((ratePctPerWeek / 100) * kg * KCAL_PER_KG) / 7;
}

/** True when the rate lies outside the phase's recommended band. */
export function isRateOutsideBand(phase: Phase, ratePctPerWeek: number): boolean {
    const { min, max } = PHASE_RATES[phase];
    return ratePctPerWeek < min - 1e-9 || ratePctPerWeek > max + 1e-9;
}
