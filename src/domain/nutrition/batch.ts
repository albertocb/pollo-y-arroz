/**
 * Batch cooking (docs/PRODUCTO.md): raw ingredients are added up, the whole
 * cooked batch is weighed once, and each portion is its share of that weight.
 * Water lost or gained while cooking does not matter.
 */

/** Nutrients per 100 g. Fibre without data (`fiber` null or `fiberKnown` false) counts as 0 and marks the result as partial. */
export type Per100g = { kcal: number; protein: number; carbs: number; fat: number; fiber?: number | null; fiberKnown?: boolean };

/**
 * Absolute nutrients. `fiberPartial` says some part had no fibre data, so
 * `fiber` is only what is known: the real amount is higher.
 */
export type Nutrients = { kcal: number; protein: number; carbs: number; fat: number; fiber: number; fiberPartial: boolean };

export type BatchIngredient = { rawGrams: number; per100g: Per100g };

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, fiberPartial: false };

/** True when the food's fibre is known (0 included); false when its label or source had none. */
export function hasFiber(per100g: Per100g): boolean {
    return per100g.fiber != null && per100g.fiberKnown !== false;
}

export function scale(per100g: Per100g, grams: number): Nutrients {
    if (!(grams >= 0)) throw new RangeError('grams must be zero or more');
    const f = grams / 100;
    return {
        kcal: per100g.kcal * f,
        protein: per100g.protein * f,
        carbs: per100g.carbs * f,
        fat: per100g.fat * f,
        fiber: (per100g.fiber ?? 0) * f,
        fiberPartial: !hasFiber(per100g),
    };
}

export function add(a: Nutrients, b: Nutrients): Nutrients {
    return {
        kcal: a.kcal + b.kcal,
        protein: a.protein + b.protein,
        carbs: a.carbs + b.carbs,
        fat: a.fat + b.fat,
        fiber: a.fiber + b.fiber,
        fiberPartial: a.fiberPartial || b.fiberPartial,
    };
}

/** Everything in the batch, from the raw weights. Cooking oil belongs here too. */
export function batchTotal(ingredients: BatchIngredient[]): Nutrients {
    return ingredients.reduce((sum, i) => add(sum, scale(i.per100g, i.rawGrams)), ZERO);
}

/** A portion weighed after cooking: its share of the cooked batch's weight. */
export function portionByWeight(total: Nutrients, cookedBatchGrams: number, portionGrams: number): Nutrients {
    if (!(cookedBatchGrams > 0)) throw new RangeError('the cooked batch must weigh more than 0 g');
    if (!(portionGrams >= 0)) throw new RangeError('portion must be zero or more');
    const share = portionGrams / cookedBatchGrams;
    return {
        kcal: total.kcal * share,
        protein: total.protein * share,
        carbs: total.carbs * share,
        fat: total.fat * share,
        fiber: total.fiber * share,
        fiberPartial: total.fiberPartial,
    };
}

/** A portion as a fraction of the batch ("1 of 5 containers"), for when it is not weighed. */
export function portionByFraction(total: Nutrients, portions: number, taken = 1): Nutrients {
    if (!(portions > 0)) throw new RangeError('portions must be more than 0');
    return portionByWeight(total, portions, taken);
}

/** Honest rounding for display: kcal to 10, grams to 1 (docs/EVIDENCIA.md §5). */
export function rounded(n: Nutrients): Nutrients {
    return {
        kcal: Math.round(n.kcal / 10) * 10,
        protein: Math.round(n.protein),
        carbs: Math.round(n.carbs),
        fat: Math.round(n.fat),
        fiber: Math.round(n.fiber),
        fiberPartial: n.fiberPartial,
    };
}

/** Cooked grams still left, never below 0 (portions may be weighed a little generously). */
export function remainingGrams(cookedBatchGrams: number, takenGrams: number): number {
    return Math.max(0, cookedBatchGrams - takenGrams);
}

/** Containers left when the batch was split into `portions`, to one decimal. */
export function remainingPortions(cookedBatchGrams: number, portions: number, takenGrams: number): number {
    if (!(cookedBatchGrams > 0 && portions > 0)) return 0;
    return Math.round((remainingGrams(cookedBatchGrams, takenGrams) / cookedBatchGrams) * portions * 10) / 10;
}

/** Nutrients per 100 g of the cooked batch, to show next to it. */
export function per100gCooked(total: Nutrients, cookedBatchGrams: number): Nutrients {
    return portionByWeight(total, cookedBatchGrams, 100);
}
