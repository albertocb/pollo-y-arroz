import { useEffect, useReducer } from 'react';
import { deviceLanguage } from '../i18n';
import { searchNames, type PendingItem } from '../domain/shopping/purchases';
import { suggestForNames, type Suggestion } from '../sources/cofid';

export type Proposal = { foods: Suggestion[]; proposed: Suggestion | null };

/** Kept while the app is open: the names on receipts repeat. */
const found = new Map<string, Proposal>();
const keyOf = (item: PendingItem) => searchNames(item.product).join('\n');

/** The foods closest to each product, once they are worked out: one product at a time, so a long receipt never freezes the screen. */
export function useSuggestions(items: readonly PendingItem[]): (item: PendingItem) => Proposal | undefined {
    'use no memo';
    const [, refresh] = useReducer((n: number) => n + 1, 0);
    const next = items.find((i) => !found.has(keyOf(i)));
    const nextKey = next && keyOf(next);
    useEffect(() => {
        if (nextKey == null) return;
        const timer = setTimeout(() => {
            found.set(nextKey, suggestForNames(nextKey.split('\n'), deviceLanguage()));
            refresh();
        }, 0);
        return () => clearTimeout(timer);
    }, [nextKey]);
    return (item) => found.get(keyOf(item));
}
