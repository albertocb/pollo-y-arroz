import { create } from 'zustand';
import type { Freezes } from '../repositories/recipes';
import type { FoodState } from '../sources/genericFoods';

export type DraftIngredient = { foodId: number; name: string; state: FoodState; kcal: number; protein: number; carbs: number; fat: number; fiber: number; rawGrams: string };
export type PickedFood = Omit<DraftIngredient, 'rawGrams'>;

/** The ingredient list shared by the batch and the recipe being written. */
export type IngredientDraft = {
    ingredients: DraftIngredient[];
    addIngredient: (ingredient: PickedFood, rawGrams?: string) => void;
    setRawGrams: (index: number, grams: string) => void;
    removeIngredient: (index: number) => void;
};

function ingredientActions(set: (fn: (s: { ingredients: DraftIngredient[] }) => { ingredients: DraftIngredient[] }) => void): Omit<IngredientDraft, 'ingredients'> {
    return {
        addIngredient: (ingredient, rawGrams = '') => set((s) => ({ ingredients: [...s.ingredients, { ...ingredient, rawGrams }] })),
        setRawGrams: (index, grams) => set((s) => ({ ingredients: s.ingredients.map((i, n) => (n === index ? { ...i, rawGrams: grams } : i)) })),
        removeIngredient: (index) => set((s) => ({ ingredients: s.ingredients.filter((_, n) => n !== index) })),
    };
}

type BatchDraft = IngredientDraft & {
    name: string;
    cookedGrams: string;
    portions: string;
    /** The recipe this batch starts from, if any. */
    recipeId: number | null;
    setName: (name: string) => void;
    setCookedGrams: (grams: string) => void;
    setPortions: (portions: string) => void;
    /** Starts a batch from a recipe: its name, amounts and usual containers. */
    startFromRecipe: (recipe: { id: number; name: string; portions: number | null; ingredients: (PickedFood & { rawGrams: number })[] }) => void;
    reset: () => void;
};

const EMPTY_BATCH = { name: '', ingredients: [], cookedGrams: '', portions: '', recipeId: null };

/** The batch being written, kept while the user goes to pick, scan or create an ingredient. */
export const useBatchDraft = create<BatchDraft>((set) => ({
    ...EMPTY_BATCH,
    ...ingredientActions(set),
    setName: (name) => set({ name }),
    setCookedGrams: (cookedGrams) => set({ cookedGrams }),
    setPortions: (portions) => set({ portions }),
    startFromRecipe: (recipe) =>
        set({
            ...EMPTY_BATCH,
            recipeId: recipe.id,
            name: recipe.name,
            portions: recipe.portions ? String(recipe.portions) : '',
            ingredients: recipe.ingredients.map((i) => ({ ...i, rawGrams: String(i.rawGrams) })),
        }),
    reset: () => set(EMPTY_BATCH),
}));

type RecipeDraft = IngredientDraft & {
    /** The recipe being edited; null for a new one. */
    id: number | null;
    name: string;
    notes: string;
    freezes: Freezes | null;
    photoUri: string | null;
    setName: (name: string) => void;
    setNotes: (notes: string) => void;
    setFreezes: (freezes: Freezes | null) => void;
    setPhotoUri: (uri: string | null) => void;
    load: (recipe: { id: number; name: string; notes: string | null; freezes: Freezes | null; photoUri: string | null; ingredients: (PickedFood & { rawGrams: number })[] }) => void;
    reset: () => void;
};

const EMPTY_RECIPE = { id: null, name: '', notes: '', freezes: null, photoUri: null, ingredients: [] };

/** The recipe being written or edited. */
export const useRecipeDraft = create<RecipeDraft>((set) => ({
    ...EMPTY_RECIPE,
    ...ingredientActions(set),
    setName: (name) => set({ name }),
    setNotes: (notes) => set({ notes }),
    setFreezes: (freezes) => set({ freezes }),
    setPhotoUri: (photoUri) => set({ photoUri }),
    load: (recipe) => set({ ...recipe, notes: recipe.notes ?? '', ingredients: recipe.ingredients.map((i) => ({ ...i, rawGrams: String(i.rawGrams) })) }),
    reset: () => set(EMPTY_RECIPE),
}));

/** Where a scanned or newly created food goes. */
export type FoodTarget = 'log' | 'batch' | 'recipe';

export function addToDraft(target: FoodTarget, food: PickedFood): void {
    if (target === 'batch') useBatchDraft.getState().addIngredient(food);
    else if (target === 'recipe') useRecipeDraft.getState().addIngredient(food);
}
