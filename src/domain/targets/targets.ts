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
    /** Resting expenditure: no day's target goes below it (EVIDENCIA §7). */
    resting: number;
    protein: number;
    carbs: number;
    fat: number;
    /** Minimum of fibre in g, a guide rather than a limit (EVIDENCIA §9). */
    fiber: number;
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
/** g of fibre per 1000 kcal eaten (IOM 2005), never below the adult adequate intake of 25 g/day (EFSA 2010). */
export const FIBER_PER_1000_KCAL = 14;
export const FIBER_MIN = 25;

/** The day's fibre to aim for at least, for a kcal target (EVIDENCIA §9). */
export function fiberTarget(kcal: number): number {
    return Math.max(FIBER_MIN, Math.round((FIBER_PER_1000_KCAL * kcal) / 1000));
}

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
        resting,
        protein: Math.round(protein),
        carbs: Math.round(carbs),
        fat: Math.round(fat),
        fiber: fiberTarget(round10(kcal)),
        floored,
        rateOutsideBand: isRateOutsideBand(phase, ratePctPerWeek),
    };
}

/** Least kcal of a day that keeps the protein and fat of `targets`: resting expenditure, or no carbs left. */
export function dayFloor(targets: Targets): number {
    return Math.max(targets.resting, targets.kcal - targets.carbs * 4);
}

/** The same targets for a day with other kcal: only the carbs move (EVIDENCIA §11). */
export function withDayKcal(targets: Targets, kcal: number): Targets {
    const error = targets.maintenanceSource === 'data' ? MEASURED_ESTIMATE_ERROR : STARTING_ESTIMATE_ERROR;
    return {
        ...targets,
        kcal: round10(kcal),
        kcalLow: round10(kcal * (1 - error)),
        kcalHigh: round10(kcal * (1 + error)),
        carbs: Math.max(0, Math.round(targets.carbs + (kcal - targets.kcal) / 4)),
    };
}
