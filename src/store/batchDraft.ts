import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Freezes } from '../repositories/recipes';
import { amountText, defaultUnit, type AmountUnit } from '../domain/nutrition/liquid';
import type { PickedFood } from '../domain/nutrition/pickedFood';
import { parseLine } from '../domain/recipes/parseLine';
import { appendStages, draftGrams, EMPTY_DETAILS, lineFrom, newStage, toDraft, type DraftAmount, type DraftDetails, type DraftLine, type DraftStage } from '../domain/recipes/draft';
import { startBatch, type Offer, type RecipeLine } from '../domain/recipes/lines';

export type DraftIngredient = PickedFood &
    DraftAmount & {
        /** Key of the optional line of the recipe it was picked from. */
        offer?: string;
    };
export { draftGrams };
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

/** The ingredient list of the batch being written. */
export type IngredientDraft = {
    ingredients: DraftIngredient[];
    addIngredient: (ingredient: PickedFood, rawGrams?: string) => void;
    setRawGrams: (index: number, grams: string) => void;
    setUnit: (index: number, unit: AmountUnit) => void;
    removeIngredient: (index: number) => void;
};

function fromSaved(i: PickedFood & { rawGrams: number }): DraftIngredient {
    const unit = defaultUnit(i.density);
    return { ...i, rawGrams: amountText(i.rawGrams, unit, i.density), unit };
}

function withUnit<I extends DraftAmount>(i: I, unit: AmountUnit): I {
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

/** What the recipe has that a batch does not take by itself. `on` is for what is not weighed; a weighed one is in when an ingredient has its key. */
export type DraftOffer = Offer & { on: boolean };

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
    offers: DraftOffer[];
    /** Takes an optional or unweighed line of the recipe in or out. */
    toggleOffer: (key: string) => void;
    /** Starts a batch from a recipe: its name, amounts and usual containers. */
    startFromRecipe: (
        recipe: {
            id: number;
            name: string;
            portions: number | null;
            ingredients: readonly RecipeLine[];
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
    offers: [],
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
            toggleOffer: (key) =>
                set((s) => {
                    const offer = s.offers.find((o) => o.key === key);
                    if (!offer) return s;
                    if (!offer.weighed) return { offers: s.offers.map((o) => (o === offer ? { ...o, on: !o.on } : o)) };
                    const rest = s.ingredients.filter((i) => i.offer !== key);
                    return { ingredients: rest.length < s.ingredients.length ? rest : [...rest, { ...fromSaved(offer.weighed), offer: key }] };
                }),
            startFromRecipe: (recipe, scale = 1) => {
                const { ingredients, offers } = startBatch(recipe.ingredients, scale);
                set({
                    ...EMPTY_BATCH,
                    recipeId: recipe.id,
                    recipeScale: scale,
                    name: recipe.name,
                    portions: recipe.portions ? String(recipe.portions) : '',
                    ingredients: ingredients.map(fromSaved),
                    offers: offers.map((o) => ({ ...o, on: !o.optional && !o.weighed })),
                });
            },
            reset: () => set(EMPTY_BATCH),
        }),
        {
            name: 'draft.batch',
            storage: draftStorage,
            partialize: ({ name, ingredients, cookedGrams, portions, recipeId, recipeScale, offers }) => ({
                name,
                ingredients,
                cookedGrams,
                portions,
                recipeId,
                recipeScale,
                offers,
            }),
        },
    ),
);

type RecipeDraft = DraftDetails & {
    /** The recipe being edited; null for a new one. */
    id: number | null;
    name: string;
    notes: string;
    freezes: Freezes | null;
    photoUri: string | null;
    /** The stage a food scanned or created goes to. */
    activeStage: number | null;
    /** The ingredient being typed; it waits while its food is scanned or created. */
    lineText: string;
    setLineText: (text: string) => void;
    setName: (name: string) => void;
    setNotes: (notes: string) => void;
    setFreezes: (freezes: Freezes | null) => void;
    setPhotoUri: (uri: string | null) => void;
    setDetails: (details: Partial<Omit<DraftDetails, 'stages' | 'ingredients'>>) => void;
    setActiveStage: (key: number | null) => void;
    addLine: (line: DraftLine) => void;
    setLine: (index: number, change: Partial<DraftLine>) => void;
    setLineUnit: (index: number, unit: AmountUnit) => void;
    removeLine: (index: number) => void;
    /** Puts these stages in place of the ones there are, or after them. */
    copyStages: (stages: readonly { name: string; unattended: boolean }[], replace?: boolean) => void;
    addStage: () => number;
    setStage: (key: number, change: Partial<Omit<DraftStage, 'key'>>) => void;
    moveStage: (key: number, by: -1 | 1) => void;
    /** Its ingredients stay in the recipe, without a stage. */
    removeStage: (key: number) => void;
    load: (recipe: { id: number; name: string; notes: string | null; freezes: Freezes | null; photoUri: string | null } & Parameters<typeof toDraft>[0]) => void;
    reset: () => void;
};

const EMPTY_RECIPE = {
    ...EMPTY_DETAILS,
    id: null,
    name: '',
    notes: '',
    freezes: null,
    photoUri: null,
    activeStage: null,
    lineText: '',
};

/** The recipe being written or edited. */
export const useRecipeDraft = create<RecipeDraft>()(
    persist(
        (set, get) => ({
            ...EMPTY_RECIPE,
            setName: (name) => set({ name }),
            setNotes: (notes) => set({ notes }),
            setFreezes: (freezes) => set({ freezes }),
            setPhotoUri: (photoUri) => set({ photoUri }),
            setDetails: (details) => set(details),
            setActiveStage: (activeStage) => set({ activeStage }),
            setLineText: (lineText) => set({ lineText }),
            addLine: (line) => set((s) => ({ ingredients: [...s.ingredients, line], lineText: '' })),
            setLine: (index, change) => set((s) => ({ ingredients: s.ingredients.map((i, n) => (n === index ? { ...i, ...change } : i)) })),
            setLineUnit: (index, unit) => set((s) => ({ ingredients: s.ingredients.map((i, n) => (n === index ? withUnit(i, unit) : i)) })),
            removeLine: (index) => set((s) => ({ ingredients: s.ingredients.filter((_, n) => n !== index) })),
            copyStages: (stages, replace) => set((s) => ({ stages: appendStages(replace ? [] : s.stages, stages) })),
            addStage: () => {
                const stage = newStage(get().stages);
                set((s) => ({ stages: [...s.stages, stage] }));
                return stage.key;
            },
            setStage: (key, change) => set((s) => ({ stages: s.stages.map((x) => (x.key === key ? { ...x, ...change } : x)) })),
            moveStage: (key, by) =>
                set((s) => {
                    const from = s.stages.findIndex((x) => x.key === key);
                    const to = from + by;
                    if (from < 0 || to < 0 || to >= s.stages.length) return s;
                    const stages = [...s.stages];
                    [stages[from], stages[to]] = [stages[to], stages[from]];
                    return { stages };
                }),
            removeStage: (key) => set((s) => ({ stages: s.stages.filter((x) => x.key !== key), ingredients: s.ingredients.map((i) => (i.stage === key ? { ...i, stage: null } : i)), activeStage: s.activeStage === key ? null : s.activeStage })),
            load: (recipe) => set({ ...EMPTY_RECIPE, ...toDraft(recipe), id: recipe.id, name: recipe.name, notes: recipe.notes ?? '', freezes: recipe.freezes, photoUri: recipe.photoUri }),
            reset: () => set(EMPTY_RECIPE),
        }),
        {
            name: 'draft.recipe',
            storage: draftStorage,
            // The values, without the functions that change them.
            partialize: (s) => Object.fromEntries(Object.keys(EMPTY_RECIPE).map((key) => [key, s[key as keyof typeof EMPTY_RECIPE]])) as typeof EMPTY_RECIPE,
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
    else if (target === 'recipe') {
        const { addLine, activeStage, lineText } = useRecipeDraft.getState();
        addLine(lineFrom(parseLine(lineText), food, activeStage));
    }
}
