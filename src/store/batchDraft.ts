import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Freezes } from '../repositories/recipes';
import { amountText, defaultUnit, toGrams, type AmountUnit } from '../domain/nutrition/liquid';
import { parseDecimal } from '../domain/common/numbers';
import type { PickedFood } from '../domain/nutrition/pickedFood';

/** `rawGrams` is the text typed, in `unit` (grams when it is left out, as in drafts from before it existed). */
export type DraftIngredient = PickedFood & {
    rawGrams: string;
    unit?: AmountUnit;
    /** The user typed the amount, so changing the unit corrects the unit and keeps the number. */
    typed?: boolean;
};
export type { PickedFood };

/**
 * Drafts are kept on the phone as they are typed, so a recipe half written
 * survives the system closing the app (it may, while the camera is open).
 */
const draftStorage = createJSONStorage(() => ({
    getItem: (key: string) => Storage.getItemSync(key),
    setItem: (key: string, value: string) => Storage.setItemSync(key, value),
    removeItem: (key: string) => {
        Storage.removeItemSync(key);
    },
}));

/** The ingredient list shared by the batch and the recipe being written. */
export type IngredientDraft = {
    ingredients: DraftIngredient[];
    addIngredient: (ingredient: PickedFood, rawGrams?: string) => void;
    setRawGrams: (index: number, grams: string) => void;
    setUnit: (index: number, unit: AmountUnit) => void;
    removeIngredient: (index: number) => void;
};

/** The grams of an ingredient being written, or null while its amount is not a number. */
export function draftGrams(i: DraftIngredient): number | null {
    const amount = parseDecimal(i.rawGrams);
    return amount == null ? null : toGrams(amount, i.unit ?? 'g', i.density);
}

function fromSaved(i: PickedFood & { rawGrams: number }): DraftIngredient {
    const unit = defaultUnit(i.density);
    return { ...i, rawGrams: amountText(i.rawGrams, unit, i.density), unit };
}

function withUnit(i: DraftIngredient, unit: AmountUnit): DraftIngredient {
    const grams = draftGrams(i);
    return { ...i, unit, rawGrams: i.typed || grams == null ? i.rawGrams : amountText(grams, unit, i.density) };
}

function ingredientActions(
    set: (
        fn: (s: { ingredients: DraftIngredient[] }) => {
            ingredients: DraftIngredient[];
        },
    ) => void,
): Omit<IngredientDraft, 'ingredients'> {
    return {
        addIngredient: (ingredient, rawGrams = '') =>
            set((s) => ({
                ingredients: [...s.ingredients, { ...ingredient, rawGrams, unit: defaultUnit(ingredient.density) }],
            })),
        setRawGrams: (index, grams) =>
            set((s) => ({
                ingredients: s.ingredients.map((i, n) => (n === index ? { ...i, rawGrams: grams, typed: true } : i)),
            })),
        setUnit: (index, unit) =>
            set((s) => ({
                ingredients: s.ingredients.map((i, n) => (n === index ? withUnit(i, unit) : i)),
            })),
        removeIngredient: (index) =>
            set((s) => ({
                ingredients: s.ingredients.filter((_, n) => n !== index),
            })),
    };
}

type BatchDraft = IngredientDraft & {
    name: string;
    cookedGrams: string;
    portions: string;
    /** The recipe this batch starts from, if any, and how many times it is cooked. */
    recipeId: number | null;
    recipeScale: number;
    setName: (name: string) => void;
    setCookedGrams: (grams: string) => void;
    setPortions: (portions: string) => void;
    /** Starts a batch from a recipe: its name, amounts and usual containers. */
    startFromRecipe: (
        recipe: {
            id: number;
            name: string;
            portions: number | null;
            ingredients: (PickedFood & { rawGrams: number })[];
        },
        scale?: number,
    ) => void;
    reset: () => void;
};

const EMPTY_BATCH = {
    name: '',
    ingredients: [],
    cookedGrams: '',
    portions: '',
    recipeId: null,
    recipeScale: 1,
};

/** The batch being written, kept while the user goes to pick, scan or create an ingredient. */
export const useBatchDraft = create<BatchDraft>()(
    persist(
        (set) => ({
            ...EMPTY_BATCH,
            ...ingredientActions(set),
            setName: (name) => set({ name }),
            setCookedGrams: (cookedGrams) => set({ cookedGrams }),
            setPortions: (portions) => set({ portions }),
            startFromRecipe: (recipe, scale = 1) =>
                set({
                    ...EMPTY_BATCH,
                    recipeId: recipe.id,
                    recipeScale: scale,
                    name: recipe.name,
                    portions: recipe.portions ? String(recipe.portions) : '',
                    ingredients: recipe.ingredients.map(fromSaved),
                }),
            reset: () => set(EMPTY_BATCH),
        }),
        {
            name: 'draft.batch',
            storage: draftStorage,
            partialize: ({ name, ingredients, cookedGrams, portions, recipeId, recipeScale }) => ({
                name,
                ingredients,
                cookedGrams,
                portions,
                recipeId,
                recipeScale,
            }),
        },
    ),
);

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

const EMPTY_RECIPE = {
    id: null,
    name: '',
    notes: '',
    freezes: null,
    photoUri: null,
    ingredients: [],
};

/** The recipe being written or edited. */
export const useRecipeDraft = create<RecipeDraft>()(
    persist(
        (set) => ({
            ...EMPTY_RECIPE,
            ...ingredientActions(set),
            setName: (name) => set({ name }),
            setNotes: (notes) => set({ notes }),
            setFreezes: (freezes) => set({ freezes }),
            setPhotoUri: (photoUri) => set({ photoUri }),
            load: (recipe) =>
                set({
                    ...recipe,
                    notes: recipe.notes ?? '',
                    ingredients: recipe.ingredients.map(fromSaved),
                }),
            reset: () => set(EMPTY_RECIPE),
        }),
        {
            name: 'draft.recipe',
            storage: draftStorage,
            partialize: ({ id, name, notes, freezes, photoUri, ingredients }) => ({
                id,
                name,
                notes,
                freezes,
                photoUri,
                ingredients,
            }),
        },
    ),
);

/**
 * Where a scanned or newly created food goes: logging it, the batch or
 * recipe being written, a quick batch of it alone, the screen that asks what
 * it is for (`choose`, scanning from Add), the supplement being set up, the
 * shop list, or the product of a receipt it is linked to (`link`).
 */
export type FoodTarget = 'log' | 'batch' | 'recipe' | 'quick' | 'choose' | 'supplement' | 'shopping' | 'link';

export function addToDraft(target: FoodTarget, food: PickedFood): void {
    if (target === 'batch') useBatchDraft.getState().addIngredient(food);
    else if (target === 'recipe') useRecipeDraft.getState().addIngredient(food);
}
