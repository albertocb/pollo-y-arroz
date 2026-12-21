import { create } from 'zustand';

/** The food just created for the supplement being set up, handed back to its form. */
type SupplementFood = {
    foodId: number | null;
    pick: (foodId: number) => void;
    clear: () => void;
};

export const useSupplementFood = create<SupplementFood>()((set) => ({
    foodId: null,
    pick: (foodId) => set({ foodId }),
    clear: () => set({ foodId: null }),
}));
