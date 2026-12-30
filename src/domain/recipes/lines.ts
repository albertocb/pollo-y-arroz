import type { FoodState } from '../../sources/genericFoods';
import { scaleAmounts } from '../nutrition/recipe';

/** A line of a recipe's ingredients. One without a food has only its name: no nutrients, and allergens never confirmed. */
export type RecipeLine = {
    /** Index of its stage in the recipe, or null when it has none. */
    stage: number | null;
    foodId: number | null;
    name: string;
    state: FoodState | null;
    /** Null when it is not weighed: it adds no calories. */
    rawGrams: number | null;
    measure: string | null;
    format: string | null;
    estimated: boolean;
    optional: boolean;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    fiberKnown: boolean;
    density: number | null;
};

export type WeighedLine = RecipeLine & { foodId: number; state: FoodState; rawGrams: number };

export const isWeighed = (l: RecipeLine): l is WeighedLine => l.foodId != null && l.rawGrams != null;

/** What adds up to the recipe's nutrients and starts a batch: weighed and not optional. */
export const countedLines = (lines: readonly RecipeLine[]): WeighedLine[] => lines.filter(isWeighed).filter((l) => !l.optional);

/** A food or, without one, the words written: what the allergen rules are given. */
export type Part = number | string;

/** The words of a line without a food, with how it goes in: "caldo, con apio" keeps the celery. */
export const looseName = (l: { name: string; format?: string | null }) => (l.format ? `${l.name}, ${l.format}` : l.name);

export const partOf = (l: { foodId: number | null; name: string; format?: string | null }): Part => l.foodId ?? looseName(l);

/** Something of a recipe that a batch does not take by itself: an optional line, or one that is not weighed. */
export type Offer = {
    /** Which one it is within the recipe. */
    key: string;
    foodId: number | null;
    name: string;
    measure: string | null;
    optional: boolean;
    /** Set for a weighed one: picking it adds these grams to the batch. */
    weighed: WeighedLine | null;
};

/**
 * How a batch starts from a recipe, `factor` times: the counted lines, each
 * food once with all its grams, and apart what the cook may add. Salt and the
 * like go in unless they are taken off; optional things only if picked.
 */
export function startBatch(lines: readonly RecipeLine[], factor = 1): { ingredients: WeighedLine[]; offers: Offer[] } {
    const byFood = new Map<number, WeighedLine>();
    for (const l of countedLines(lines)) {
        const seen = byFood.get(l.foodId);
        byFood.set(l.foodId, seen ? { ...seen, rawGrams: seen.rawGrams + l.rawGrams } : l);
    }
    const times = (some: WeighedLine[]) => (factor === 1 ? some : scaleAmounts(some, factor));
    const offers = lines.flatMap((l, n): Offer[] => {
        if (isWeighed(l) && !l.optional) return [];
        return [{ key: String(n), foodId: l.foodId, name: l.foodId == null ? looseName(l) : l.name, measure: l.measure, optional: l.optional, weighed: isWeighed(l) ? times([l])[0] : null }];
    });
    return { ingredients: times([...byFood.values()]), offers };
}

type KeptAmount = { foodId: number; rawGrams: number; /** It came from an optional line. */ optional?: boolean };
type Keepable = { foodId: number | null; rawGrams: number | null; optional: boolean; measure: string | null; estimated: boolean };

/** Going through ml and back moves the grams by less than this. */
const SAME = 0.06;

/**
 * A batch's amounts written back into its recipe. A food in several lines
 * shares out its new total as it was. Lines whose grams change lose how they
 * were written ("2 medianas" is no longer true); the rest keep everything.
 * Foods the batch left out go, unless optional; new ones go last (`added`).
 */
export function keepAmounts<L extends Keepable>(lines: readonly L[], amounts: readonly KeptAmount[]): { lines: L[]; added: { foodId: number; rawGrams: number }[] } {
    const totals = new Map<string, { foodId: number; optional: boolean; rawGrams: number }>();
    for (const a of amounts) {
        const optional = !!a.optional && lines.some((l) => l.foodId === a.foodId && l.optional && l.rawGrams != null);
        const key = `${a.foodId}:${optional}`;
        totals.set(key, { foodId: a.foodId, optional, rawGrams: a.rawGrams + (totals.get(key)?.rawGrams ?? 0) });
    }
    const used = new Set<string>();
    const kept = lines.flatMap((l): L[] => {
        if (l.foodId == null || l.rawGrams == null) return [l];
        const key = `${l.foodId}:${l.optional}`;
        const total = totals.get(key);
        if (!total) return l.optional ? [l] : [];
        used.add(key);
        const same = lines.filter((x) => x.foodId === l.foodId && x.optional === l.optional && x.rawGrams != null);
        const before = same.reduce((sum, x) => sum + x.rawGrams!, 0);
        if (Math.abs(total.rawGrams - before) < SAME) return [l];
        const share = (x: L) => Math.round(((x.rawGrams! * total.rawGrams) / before) * 10) / 10;
        // The last one takes what rounding leaves, so the total is exact.
        const rawGrams = l === same.at(-1) ? total.rawGrams - same.slice(0, -1).reduce((sum, x) => sum + share(x), 0) : share(l);
        return rawGrams > 0 ? [{ ...l, rawGrams, measure: null, estimated: false }] : [];
    });
    return { lines: kept, added: [...totals].filter(([key]) => !used.has(key)).map(([, { foodId, rawGrams }]) => ({ foodId, rawGrams })) };
}
