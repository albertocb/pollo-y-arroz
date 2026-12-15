import { create } from 'zustand';
import type { FoodState } from '../sources/genericFoods';

export type DraftIngredient = { foodId: number; name: string; state: FoodState; kcal: number; protein: number; carbs: number; fat: number; fiber: number; rawGrams: string };

type BatchDraft = {
    name: string;
    ingredients: DraftIngredient[];
    cookedGrams: string;
    portions: string;
    setName: (name: string) => void;
    addIngredient: (ingredient: Omit<DraftIngredient, 'rawGrams'>) => void;
    setRawGrams: (index: number, grams: string) => void;
    removeIngredient: (index: number) => void;
    setCookedGrams: (grams: string) => void;
    setPortions: (portions: string) => void;
    reset: () => void;
};

const EMPTY = { name: '', ingredients: [], cookedGrams: '', portions: '' };

/** The batch being written, kept while the user goes to pick or create an ingredient. */
export const useBatchDraft = create<BatchDraft>((set) => ({
    ...EMPTY,
    setName: (name) => set({ name }),
    addIngredient: (ingredient) => set((s) => ({ ingredients: [...s.ingredients, { ...ingredient, rawGrams: '' }] })),
    setRawGrams: (index, grams) => set((s) => ({ ingredients: s.ingredients.map((i, n) => (n === index ? { ...i, rawGrams: grams } : i)) })),
    removeIngredient: (index) => set((s) => ({ ingredients: s.ingredients.filter((_, n) => n !== index) })),
    setCookedGrams: (cookedGrams) => set({ cookedGrams }),
    setPortions: (portions) => set({ portions }),
    reset: () => set(EMPTY),
}));
