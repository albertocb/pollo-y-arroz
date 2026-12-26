import type { FoodState } from '../../sources/genericFoods';

/**
 * A food as it goes into a batch or recipe being written: what the totals
 * need, per 100 g. `fiberKnown` travels with it, so a food without fibre
 * data turns the preview into "≥ X g" like the saved batch (no false
 * precision, AGENTS rule 6). Left out by drafts saved before it existed:
 * read as known, as before.
 */
export type PickedFood = {
    foodId: number;
    name: string;
    state: FoodState;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    fiberKnown?: boolean;
    /** g/ml of a food measured by volume. */
    density?: number | null;
};

export function pickFood(food: { id: number; name: string; state: FoodState; kcal: number; protein: number; carbs: number; fat: number; fiber: number; fiberKnown: boolean; density?: number | null }): PickedFood {
    return { foodId: food.id, name: food.name, state: food.state, kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat, fiber: food.fiber, fiberKnown: food.fiberKnown, density: food.density };
}
