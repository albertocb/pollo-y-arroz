import { read, watch, type ReadFailure } from 'shared-compra-contract';
import { create } from 'zustand';
import { addDays, localDate } from '../domain/common/dates';
import { OFFER_DAYS, type SharedProduct, type SharedPurchase } from '../domain/shopping/purchases';

type Purchases = {
    products: readonly SharedProduct[];
    purchases: readonly SharedPurchase[];
    /** Null until the first read. */
    status: 'ok' | ReadFailure | null;
};

/** What Buen Rollo shares of the last shops, as last read. Only what the user accepts is saved here. */
export const usePurchases = create<Purchases>()(() => ({ products: [], purchases: [], status: null }));

let latest = 0;

/** Reads the last shops from Buen Rollo, on this phone. Never throws: without them the app works as always. */
export async function readPurchases(): Promise<void> {
    const mine = ++latest;
    let next: Purchases | null;
    try {
        const range = { from: addDays(localDate(), -OFFER_DAYS) };
        const purchases = await read('buenrollo', 'purchases', range);
        const products = await read('buenrollo', 'products', range);
        const failed = [purchases, products].find((r) => r.status !== 'ok');
        if (!failed) next = { products: products.rows, purchases: purchases.rows, status: 'ok' };
        // A passing error keeps what was read before; any other means there is nothing to see.
        else next = failed.status === 'error' ? null : { products: [], purchases: [], status: failed.status };
    } catch {
        next = null;
    }
    // A slower read that started earlier must not undo a later one.
    if (mine !== latest) return;
    if (next) usePurchases.setState(next);
    else usePurchases.setState({ status: 'error' });
}

/** Reads again each time Buen Rollo publishes; null while it is not installed. */
export function watchPurchases(): (() => void) | null {
    return watch('buenrollo', 'purchases', () => void readPurchases());
}
