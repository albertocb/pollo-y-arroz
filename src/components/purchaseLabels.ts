import type { PendingItem, PendingShop, ShopUse } from '../domain/shopping/purchases';
import { formatNumber } from '../domain/common/numbers';
import { t } from '../i18n';

/** "Mercado Azul · 28/12/2026" */
export const shopLabel = (shop: PendingShop) => `${shop.supermarketName} · ${shop.date.split('-').reverse().join('/')}`;

/** "BEEF DICED 500G · 2 unidades": as the receipt has it, to find it on paper. */
export function boughtLabel(item: PendingItem): string {
    const parts = [item.product.receipt_name];
    if (item.weightG != null) parts.push(`${formatNumber(item.weightG)} g`);
    else if (item.quantity > 1) parts.push(t('receipt.units', { n: item.quantity }));
    return parts.join(' · ');
}

export const shopUseOptions = (): { value: ShopUse; label: string }[] => [
    { value: 'cook', label: t('receipt.useCook') },
    { value: 'eat', label: t('receipt.useEat') },
];
