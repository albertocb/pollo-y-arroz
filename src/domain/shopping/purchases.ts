import { addDays } from '../common/dates';
import { normalizeForSearch } from '../common/text';

/** What something bought is for: a batch, or eaten as it is. */
export const SHOP_USES = ['cook', 'eat'] as const;
export type ShopUse = (typeof SHOP_USES)[number];
/** `ignore`: food the user does not follow here (chewing gum, the cat's). */
export const LINK_USES = [...SHOP_USES, 'ignore'] as const;
export type LinkUse = (typeof LINK_USES)[number];

/** Purchases older than this are not offered: most of it is already eaten. */
export const OFFER_DAYS = 14;
/** Buen Rollo shares 60 days: past this, a purchase can no longer come back. */
export const FORGET_DAYS = 90;

/** A row of `products` in shared-compra-contract (version 1), with what is used here. Null is "not known". */
export type SharedProduct = {
    product_id: string;
    supermarket_id: string;
    supermarket_name: string;
    code: string | null;
    receipt_name: string;
    display_name: string | null;
    size_value: number | null;
    size_unit: 'g' | 'ml' | 'unit' | null;
};
/** A row of `purchases`. */
export type SharedPurchase = { purchase_id: string; product_id: string; purchased_on: string; quantity: number; weight_g: number | null };

export type ProductKey = { supermarketId: string; code: string; receiptName: string };
export type ProductLink = ProductKey & { foodId: number | null; use: LinkUse; linkedOn: string };

/**
 * `known`: this very product was linked before. `similar`: the same shop has
 * one with the same code or the same name, but not both, so the user is asked.
 */
export type Match = { kind: 'known'; foodId: number; use: ShopUse } | { kind: 'similar'; foodId: number; use: ShopUse } | { kind: 'new' };

export type PendingItem = {
    /** Unique in the whole list. */
    key: string;
    product: SharedProduct;
    purchaseIds: string[];
    purchasedOn: string; // YYYY-MM-DD
    quantity: number;
    /** All of it together, when sold by weight. */
    weightG: number | null;
    match: Match;
};

/** One visit to a shop. */
export type PendingShop = { key: string; supermarketName: string; date: string; items: PendingItem[]; ignored: PendingItem[] };

export const productKey = (p: SharedProduct): ProductKey => ({ supermarketId: p.supermarket_id, code: p.code ?? '', receiptName: p.receipt_name });

function findMatch(product: SharedProduct, links: readonly ProductLink[]): Match | 'ignored' {
    const key = productKey(product);
    const inShop = links.filter((l) => l.supermarketId === key.supermarketId);
    const same = inShop.find((l) => l.code === key.code && l.receiptName === key.receiptName);
    if (same?.use === 'ignore') return 'ignored';
    if (same?.foodId != null) return { kind: 'known', foodId: same.foodId, use: same.use as ShopUse };
    const near = inShop
        .filter((l) => l.foodId != null && l.use !== 'ignore' && ((key.code !== '' && l.code === key.code) || l.receiptName === key.receiptName))
        .sort((a, b) => b.linkedOn.localeCompare(a.linkedOn))[0];
    return near ? { kind: 'similar', foodId: near.foodId!, use: near.use as ShopUse } : { kind: 'new' };
}

/**
 * The purchases still to go through, by shop and day, the latest first. A
 * purchase whose product has not arrived yet is skipped: Buen Rollo writes
 * the two tables one after the other.
 */
export function pendingShops(products: readonly SharedProduct[], purchases: readonly SharedPurchase[], links: readonly ProductLink[], handled: ReadonlySet<string>, today: string): PendingShop[] {
    const byId = new Map(products.map((p) => [p.product_id, p]));
    const from = addDays(today, -OFFER_DAYS);
    const shops = new Map<string, PendingShop>();
    const items = new Map<string, PendingItem>();
    for (const p of purchases) {
        const product = byId.get(p.product_id);
        if (!product || p.purchased_on < from || handled.has(p.purchase_id)) continue;
        const shopKey = `${p.purchased_on}|${product.supermarket_id}`;
        const key = `${shopKey}|${p.product_id}`;
        const seen = items.get(key);
        // Two receipts of the same day.
        if (seen) {
            seen.purchaseIds.push(p.purchase_id);
            seen.quantity += p.quantity;
            seen.weightG = seen.weightG != null && p.weight_g != null ? seen.weightG + p.weight_g : null;
            continue;
        }
        const found = findMatch(product, links);
        const item: PendingItem = { key, product, purchaseIds: [p.purchase_id], purchasedOn: p.purchased_on, quantity: p.quantity, weightG: p.weight_g, match: found === 'ignored' ? { kind: 'new' } : found };
        items.set(key, item);
        const shop = shops.get(shopKey) ?? { key: shopKey, supermarketName: product.supermarket_name, date: p.purchased_on, items: [], ignored: [] };
        shops.set(shopKey, shop);
        (found === 'ignored' ? shop.ignored : shop.items).push(item);
    }
    // With only things left out by the user there is nothing to go through.
    return [...shops.values()].filter((s) => s.items.length > 0).sort((a, b) => b.key.localeCompare(a.key));
}

/** "BEEF DICED 500G" → "Beef diced": a readable name, without the size of the pack. */
export function productName(product: SharedProduct): string {
    const raw = (product.display_name ?? product.receipt_name).replace(/\s+/g, ' ').trim();
    const cut =
        raw
            .replace(/\b(pack de|pack of) \d+\b|\b(\d+\s?x\s?)?\d+([.,]\d+)?\s?(kg|g|gr|ml|cl|l|ltr|pt|pk|pack|pints?|pintas?|ud|uds|unidad|unidades)\b\.?/gi, ' ')
            .replace(/\s+/g, ' ')
            .replace(/^[\s,]+|[\s,]+$/g, '') || raw;
    // Receipts print in capitals; a name the user wrote stays as it is.
    return cut === cut.toUpperCase() ? cut.charAt(0) + cut.slice(1).toLowerCase() : cut;
}

/** The names to look a product up by: what the shop printed and what the user calls it. */
export function searchNames(product: SharedProduct): string[] {
    const names = [product.display_name, product.receipt_name].filter((n): n is string => !!n?.trim());
    return names.filter((n, i) => names.findIndex((m) => normalizeForSearch(m) === normalizeForSearch(n)) === i);
}

/**
 * Grams in one pack, or null when the receipt does not say. What is sold by
 * weight counts as what was taken each time.
 */
export function packGramsOf(item: Pick<PendingItem, 'product' | 'quantity' | 'weightG'>, density: number): number | null {
    if (item.weightG != null) return Math.round(item.weightG / Math.max(1, item.quantity));
    const { size_value: size, size_unit: unit } = item.product;
    if (size == null || !(size > 0)) return null;
    if (unit === 'g') return size;
    return unit === 'ml' ? Math.round(size * density) : null;
}

/** Bundled foods that are usually eaten as they are. Oil, butter or sugar are "ready" too, but go into the pot. */
const EATEN_AS_IS = new Set(['banana', 'apple', 'orange', 'mango', 'watermelon', 'avocado', 'bread_white', 'bread_wholewheat', 'milk_whole', 'milk_semi', 'milk_skimmed', 'yogurt_plain', 'greek_yogurt_0', 'cottage_cheese', 'cheese_cured', 'almonds', 'walnuts', 'peanut_butter', 'beer', 'red_wine']);

/** What a food is most likely bought for; the user changes it with a tap and it is remembered. */
export function guessUse(food: { genericKey: string | null; state: 'raw' | 'cooked' | 'ready' }): ShopUse {
    if (food.genericKey) return EATEN_AS_IS.has(food.genericKey) ? 'eat' : 'cook';
    return food.state === 'raw' ? 'cook' : 'eat';
}

const STATE_ORDER = { raw: 0, ready: 1, cooked: 2 };

/** What is bought to cook is weighed raw: values of the raw food go first, those of the cooked one last. */
export function rawFirst<T extends { state: 'raw' | 'cooked' | 'ready' }>(foods: readonly T[]): T[] {
    return [...foods].sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]);
}
