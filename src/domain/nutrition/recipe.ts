/**
 * Recipes and the batches cooked from them. A recipe holds the usual raw
 * amounts; each batch may change them (more carrot, no extra oil) without
 * touching the recipe.
 */

export type Amount = { foodId: number; name: string; rawGrams: number };

export type Change =
    | { kind: 'more' | 'less'; foodId: number; name: string; recipeGrams: number; batchGrams: number }
    | { kind: 'added'; foodId: number; name: string; batchGrams: number }
    | { kind: 'left_out'; foodId: number; name: string; recipeGrams: number };

function sumByFood(amounts: Amount[]): Map<number, Amount> {
    const byFood = new Map<number, Amount>();
    for (const a of amounts) {
        const seen = byFood.get(a.foodId);
        byFood.set(a.foodId, seen ? { ...seen, rawGrams: seen.rawGrams + a.rawGrams } : { ...a });
    }
    return byFood;
}

/**
 * How a batch differs from its recipe, ingredient by ingredient, in the
 * recipe's order and then what the batch added. Differences under
 * `toleranceGrams` (scales wobble) or 2 % are not changes.
 */
export function changesFromRecipe(recipe: Amount[], batch: Amount[], toleranceGrams = 2): Change[] {
    const fromRecipe = sumByFood(recipe);
    const fromBatch = sumByFood(batch);
    const changes: Change[] = [];
    for (const r of fromRecipe.values()) {
        const b = fromBatch.get(r.foodId);
        if (!b) {
            changes.push({ kind: 'left_out', foodId: r.foodId, name: r.name, recipeGrams: r.rawGrams });
            continue;
        }
        const diff = b.rawGrams - r.rawGrams;
        if (Math.abs(diff) <= Math.max(toleranceGrams, r.rawGrams * 0.02)) continue;
        changes.push({ kind: diff > 0 ? 'more' : 'less', foodId: r.foodId, name: r.name, recipeGrams: r.rawGrams, batchGrams: b.rawGrams });
    }
    for (const b of fromBatch.values()) {
        if (!fromRecipe.has(b.foodId)) changes.push({ kind: 'added', foodId: b.foodId, name: b.name, batchGrams: b.rawGrams });
    }
    return changes;
}

/** Every amount times `factor` (a double batch is 2), to the gram, or to the ml for what is measured by volume. */
export function scaleAmounts<T extends { rawGrams: number; density?: number | null }>(amounts: T[], factor: number): T[] {
    if (!(factor > 0)) throw new RangeError('factor must be more than 0');
    return amounts.map((a) => ({ ...a, rawGrams: a.density ? Math.round((a.rawGrams * factor) / a.density) * a.density : Math.round(a.rawGrams * factor) }));
}
