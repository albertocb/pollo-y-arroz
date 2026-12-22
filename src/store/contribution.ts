import { create } from 'zustand';
import type { LabelValues } from '../sources/offContribute';
import type { OffProduct } from '../sources/openFoodFacts';

/** What the product form hands to the screen that sends it to Open Food Facts. */
export type ContributionDraft = {
    barcode: string;
    /** What Open Food Facts has of it; null when it does not know the product. */
    current: OffProduct | null;
    name: string;
    brand: string;
    packGrams: number | null;
    /** Only what the user typed from the label: null for the rest, such as values picked from CoFID. */
    values: LabelValues;
};

type ContributionStore = {
    draft: ContributionDraft | null;
    /** Barcodes sent since the app opened, so the form says so instead of offering it again. */
    sent: string[];
    start: (draft: ContributionDraft) => void;
    markSent: (barcode: string) => void;
};

export const useContribution = create<ContributionStore>()((set) => ({
    draft: null,
    sent: [],
    start: (draft) => set({ draft }),
    markSent: (barcode) => set((s) => ({ sent: [...s.sent, barcode] })),
}));
