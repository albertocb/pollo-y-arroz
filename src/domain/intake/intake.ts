/**
 * Water, caffeine and supplements: reference values and sums. Every figure
 * comes from docs/EVIDENCIA.md §10.
 */

/** What a dose, or a day, gives. Null means unknown or nothing logged, never zero. */
export type Amounts = {
    waterMl: number | null;
    caffeineMg: number | null;
    creatineG: number | null;
    collagenG: number | null;
    vitaminCMg: number | null;
    vitaminDUg: number | null;
};

export const NO_AMOUNTS: Amounts = { waterMl: null, caffeineMg: null, creatineG: null, collagenG: null, vitaminCMg: null, vitaminDUg: null };
const KEYS = Object.keys(NO_AMOUNTS) as (keyof Amounts)[];

/** Drinks a day: 80 % of EFSA's total water (2.5 L men, 2.0 L women); food brings the rest. */
export const WATER_TARGET_ML = { male: 2000, female: 1600 } as const;
/** Healthy adults, from all sources; also the most the user can set. */
export const CAFFEINE_LIMIT_MG = 400;
export const CAFFEINE_SINGLE_MG = 200;
/** From this share of the limit on, the app says the limit is close. */
const CAFFEINE_NEAR = 0.8;
/** A 250 ml coffee. */
export const COFFEE = { caffeineMg: 107, waterMl: 250 } as const;
export const CREATINE_DOSE_G = 5;
/** Tolerable upper intake for adults: 4,000 IU. */
export const VITAMIN_D_MAX_UG = 100;
const IU_PER_UG = 40;

export const iuToUg = (iu: number) => iu / IU_PER_UG;
export const ugToIu = (ug: number) => ug * IU_PER_UG;

export function scaleAmounts(a: Amounts, times: number): Amounts {
    return Object.fromEntries(KEYS.map((k) => [k, a[k] == null ? null : a[k] * times])) as Amounts;
}

export function sumAmounts(list: Amounts[]): Amounts {
    const sum = { ...NO_AMOUNTS };
    for (const a of list) for (const k of KEYS) if (a[k] != null) sum[k] = (sum[k] ?? 0) + a[k];
    return sum;
}

export function waterTarget(sex: 'male' | 'female' | null | undefined, own?: number | null): number {
    return own ?? WATER_TARGET_ML[sex ?? 'male'];
}

export function caffeineLimit(own?: number | null): number {
    return Math.min(own ?? CAFFEINE_LIMIT_MG, CAFFEINE_LIMIT_MG);
}

export type CaffeineLevel = 'ok' | 'near' | 'over';

export function caffeineLevel(mg: number, limit: number): CaffeineLevel {
    if (mg > limit) return 'over';
    return mg >= limit * CAFFEINE_NEAR ? 'near' : 'ok';
}

/** Whether the usual doses of the day are in; a slightly short scoop still counts as one. */
export const isDone = (doses: number, dosesPerDay: number) => Math.round(doses) >= dosesPerDay;
