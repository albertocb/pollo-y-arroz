import { create } from 'zustand';
import type { PendingItem, ShopUse } from '../domain/shopping/purchases';

/** The product of a receipt the user is saying what it is, while they search, scan or write its food. */
export const usePurchaseLink = create<{ item: PendingItem | null; use: ShopUse; start: (item: PendingItem, use: ShopUse) => void; setUse: (use: ShopUse) => void }>()((set) => ({
    item: null,
    use: 'cook',
    start: (item, use) => set({ item, use }),
    setUse: (use) => set({ use }),
}));
