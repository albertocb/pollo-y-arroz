import { db } from '../db/client';
import { productName, type PendingItem, type ShopUse } from '../domain/shopping/purchases';
import { t } from '../i18n';
import { getFood, type Food } from '../repositories/foods';
import { acceptPurchase, checkProduct, checkSameFood, copyFoodFor, foodFromSuggestion, howToLink } from '../repositories/purchases';
import type { Suggestion } from '../sources/cofid';
import { showDialog } from '../store/dialog';
import { confirmAllergens } from './confirmAllergens';

/** The product is this very food (its barcode, or the user says so). */
export function linkSameFood(item: PendingItem, foodId: number, use: ShopUse, done?: () => void, onCancel?: () => void): void {
    confirmAllergens(
        checkSameFood(db, item.product, foodId),
        getFood(db, foodId)?.name ?? productName(item.product),
        () => {
            acceptPurchase(db, item, foodId, use);
            done?.();
        },
        onCancel,
    );
}

/** The product is like this one of the tables. */
export function linkSuggestion(item: PendingItem, suggestion: Suggestion, use: ShopUse, done?: () => void): void {
    confirmAllergens(checkProduct(db, item.product, suggestion), productName(item.product), () => {
        acceptPurchase(db, item, foodFromSuggestion(db, item.product, suggestion), use);
        done?.();
    });
}

/**
 * The user picked a saved food. When it has a label or barcode of its own, it
 * is asked whether it is the same product: another brand can be alike in
 * calories and not in allergens.
 */
export function linkFood(item: PendingItem, food: Food, use: ShopUse, done?: () => void): void {
    const same = () => linkSameFood(item, food.id, use, done);
    const alike = () =>
        confirmAllergens(checkProduct(db, item.product, food), productName(item.product), () => {
            acceptPurchase(db, item, copyFoodFor(db, item.product, food), use);
            done?.();
        });
    const how = howToLink(db, food, item.product);
    if (how === 'share') return same();
    if (how === 'copy') return alike();
    showDialog(
        t('receipt.sameTitle', { name: food.name }),
        t('receipt.sameBody'),
        [
            { text: t('receipt.sameYes'), onPress: same },
            { text: t('receipt.sameNo'), onPress: alike },
            { text: t('common.cancel'), style: 'cancel' },
        ],
        { cancelable: true },
    );
}
