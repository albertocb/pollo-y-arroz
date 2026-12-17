/**
 * Daily targets from the profile, the phase and the current (trend) weight.
 * Every figure comes from docs/EVIDENCIA.md.
 */
import { ACTIVITY_FACTORS, ActivityLevel, ageOn, katchMcArdle, mifflinStJeor, Sex } from '../energy/bootstrap';
import { dailyAdjustment, isRateOutsideBand, Phase } from './phases';

export type TargetInput = {
    sex: Sex;
    birthDate: string; // YYYY-MM-DD
    heightCm: number;
    activity: ActivityLevel;
    phase: Phase;
    ratePctPerWeek: number;
    kg: number; // trend weight when there is one
    bodyFatPct?: number | null;
    today: string; // YYYY-MM-DD
    /** Maintenance measured from intake and trend weight (energy/adaptive.ts); the formula when absent. */
    measuredMaintenance?: number | null;
};

export type Targets = {
    kcal: number;
    /** Honest band: ±10 % around the formula, ±5 % once measured (EVIDENCIA §4). */
    kcalLow: number;
    kcalHigh: number;
    maintenance: number;
    maintenanceLow: number;
    maintenanceHigh: number;
    /** Where maintenance comes from: the starting formula or the user's own data. */
    maintenanceSource: 'formula' | 'data';
    protein: number;
    carbs: number;
    fat: number;
    /** The target was raised to the resting expenditure (EVIDENCIA §7). */
    floored: boolean;
    rateOutsideBand: boolean;
};

/** Spread of the formulas against measured expenditure: they only start the estimate. */
export const STARTING_ESTIMATE_ERROR = 0.1;
/** Band once maintenance is measured: logging and the 7700 kcal/kg rule still err (practical judgement). */
export const MEASURED_ESTIMATE_ERROR = 0.05;
/** g of protein per kg of body weight when bulking or maintaining (Morton 2018: ≥1.6, up to 2.2). */
export const PROTEIN_PER_KG = 1.8;
/** g of protein per kg of lean mass when cutting (Helms 2014: 2.3–3.1). */
export const CUT_PROTEIN_PER_KG_LEAN = 2.5;
/** g/kg of body weight when cutting with no body fat estimate (≈2.6 g/kg lean at 15 % fat). */
export const CUT_PROTEIN_PER_KG = 2.2;
/** Share of kcal from fat (Helms 2014: 15–30 %), with a floor in g/kg (Iraki 2019: 0.5–1.5). */
export const FAT_SHARE = 0.25;
export const FAT_MIN_PER_KG = 0.5;

const round10 = (n: number) => Math.round(n / 10) * 10;

/** Resting and total expenditure from the formulas: the starting point before there is data. */
export function formulaExpenditure(input: Pick<TargetInput, 'sex' | 'birthDate' | 'heightCm' | 'activity' | 'kg' | 'bodyFatPct' | 'today'>): {
    resting: number;
    maintenance: number;
} {
    const { sex, birthDate, heightCm, activity, kg, bodyFatPct, today } = input;
    const age = ageOn(birthDate, today);
    const resting = bodyFatPct ? katchMcArdle({ kg, bodyFatPct }) : mifflinStJeor({ sex, kg, heightCm, age });
    return { resting, maintenance: resting * ACTIVITY_FACTORS[activity] };
}

export function computeTargets(input: TargetInput): Targets {
    const { phase, ratePctPerWeek, kg, bodyFatPct, measuredMaintenance } = input;
    const formula = formulaExpenditure(input);
    const resting = formula.resting;
    const measured = measuredMaintenance != null && measuredMaintenance > 0;
    const maintenance = measured ? measuredMaintenance : formula.maintenance;
    const error = measured ? MEASURED_ESTIMATE_ERROR : STARTING_ESTIMATE_ERROR;
    const wanted = maintenance + dailyAdjustment(ratePctPerWeek, kg);
    const floored = wanted < resting;
    const kcal = Math.max(wanted, resting);

    let protein: number;
    if (phase === 'cut') protein = bodyFatPct ? CUT_PROTEIN_PER_KG_LEAN * kg * (1 - bodyFatPct / 100) : CUT_PROTEIN_PER_KG * kg;
    else protein = PROTEIN_PER_KG * kg;
    const fat = Math.max((kcal * FAT_SHARE) / 9, FAT_MIN_PER_KG * kg);
    const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);

    return {
        kcal: round10(kcal),
        kcalLow: round10(kcal * (1 - error)),
        kcalHigh: round10(kcal * (1 + error)),
        maintenance: round10(maintenance),
        maintenanceLow: round10(maintenance * (1 - error)),
        maintenanceHigh: round10(maintenance * (1 + error)),
        maintenanceSource: measured ? 'data' : 'formula',
        protein: Math.round(protein),
        carbs: Math.round(carbs),
        fat: Math.round(fat),
        floored,
        rateOutsideBand: isRateOutsideBand(phase, ratePctPerWeek),
    };
}
