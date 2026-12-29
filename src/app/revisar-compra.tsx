import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { alertLabel } from '../components/allergenLabels';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chips } from '../components/Chips';
import { confirmAllergens } from '../components/confirmAllergens';
import { foodDetail } from '../components/FoodList';
import { Header } from '../components/Header';
import { linkFood, linkSuggestion } from '../components/linkPurchase';
import { Divider, ListRow } from '../components/ListRow';
import { boughtLabel, shopLabel, shopUseOptions } from '../components/purchaseLabels';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { formatNumber } from '../domain/common/numbers';
import { guessUse, productName, type PendingItem, type PendingShop, type ShopUse } from '../domain/shopping/purchases';
import { useSuggestions, type Proposal } from '../hooks/useSuggestions';
import { t } from '../i18n';
import { checkEach, checkFoods } from '../repositories/allergens';
import type { Food } from '../repositories/foods';
import { acceptKnown, dismissShop, foodsById, ignoreProduct, listPending, stopIgnoring } from '../repositories/purchases';
import { readPurchases, usePurchases } from '../sharing/buenRollo';
import { showDialog } from '../store/dialog';
import { usePurchaseLink } from '../store/purchaseLink';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';

/**
 * Goes through the food of the last receipts of Buen Rollo. What was linked
 * before is added with one tap; the rest is asked once and remembered. Each
 * answer is saved at once, so it can be left halfway. Nothing is logged as
 * eaten: it only goes onto the shop list.
 */
export default function ReviewPurchases() {
    const { products, purchases, status } = usePurchases();
    // Buen Rollo may open this screen right after saving a receipt.
    useEffect(() => void readPurchases(), []);
    const shops = useDbQuery((d) => listPending(d, products, purchases));
    const suggestionFor = useSuggestions(shops.flatMap((s) => s.items.filter((i) => i.match.kind === 'new')));

    return (
        <Screen pushed>
            <Header title={t('receipt.title')} />
            {shops.length === 0 ? (
                <>
                    <Card>
                        <AppText secondary>{t(status === 'ok' ? 'receipt.nothing' : status === 'incompatible' ? 'receipt.incompatible' : status === null ? 'receipt.reading' : 'receipt.notShared')}</AppText>
                    </Card>
                    <Button label={t('receipt.seeList')} onPress={() => router.replace('/compra')} />
                </>
            ) : (
                <>
                    <AppText variant="caption" secondary>
                        {t('receipt.hint')}
                    </AppText>
                    {shops.map((shop) => (
                        <ShopReview key={shop.key} shop={shop} suggestionFor={suggestionFor} />
                    ))}
                </>
            )}
        </Screen>
    );
}

function choose(item: PendingItem, use: ShopUse) {
    usePurchaseLink.getState().start(item, use);
    router.push('/elegir-alimento');
}

function scan(item: PendingItem, use: ShopUse) {
    usePurchaseLink.getState().start(item, use);
    router.push({ pathname: '/escanear', params: { for: 'link' } });
}

function ShopReview({ shop, suggestionFor }: { shop: PendingShop; suggestionFor: (item: PendingItem) => Proposal | undefined }) {
    const known = shop.items.filter((i) => i.match.kind === 'known');
    const toAsk = shop.items.filter((i) => i.match.kind !== 'known');
    const ids = shop.items.flatMap((i) => (i.match.kind === 'new' ? [] : [i.match.foodId]));
    const foods = useDbQuery((d) => foodsById(d, ids));
    const allergens = useDbQuery((d) => checkEach(d, ids));
    const addKnown = () => confirmAllergens(checkFoods(db, known.map((i) => (i.match.kind === 'known' ? i.match.foodId : 0))), t('receipt.ofShop', { shop: shop.supermarketName }), () => acceptKnown(db, known));
    const leaveOut = () =>
        showDialog(t('receipt.dismissTitle'), t('receipt.dismissBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('receipt.dismiss'), style: 'destructive', onPress: () => dismissShop(db, shop) },
        ]);

    return (
        <>
            <AppText variant="heading">{shopLabel(shop)}</AppText>
            {known.length > 0 ? (
                <Card style={{ gap: spacing.s }}>
                    <AppText variant="label" secondary>
                        {t('receipt.known')}
                    </AppText>
                    <View>
                        {known.map((item, i) => {
                            if (item.match.kind !== 'known') return null;
                            const { foodId, use } = item.match;
                            return (
                                <View key={item.key}>
                                    {i > 0 ? <Divider /> : null}
                                    <ListRow
                                        title={foods.get(foodId)?.name ?? productName(item.product)}
                                        detail={`${t(use === 'eat' ? 'receipt.useEat' : 'receipt.useCook')} · ${boughtLabel(item)}`}
                                        warning={alertLabel(allergens.get(foodId))}
                                        accessibilityHint={t('receipt.changeHint')}
                                        onPress={() => choose(item, use)}
                                    />
                                </View>
                            );
                        })}
                    </View>
                    <Button label={known.length === 1 ? t('receipt.addKnownOne') : t('receipt.addKnown', { n: known.length })} onPress={addKnown} />
                </Card>
            ) : null}
            {toAsk.map((item) => (
                <AskItem key={item.key} item={item} similar={item.match.kind === 'similar' ? foods.get(item.match.foodId) : undefined} proposal={item.match.kind === 'new' ? suggestionFor(item) : undefined} />
            ))}
            {shop.ignored.length > 0 ? (
                <Card style={{ paddingVertical: 4 }}>
                    <AppText variant="label" secondary style={{ paddingTop: spacing.s }}>
                        {t('receipt.ignored')}
                    </AppText>
                    {shop.ignored.map((item) => (
                        <ListRow key={item.key} title={productName(item.product)} detail={t('receipt.offerAgain')} onPress={() => stopIgnoring(db, item)} />
                    ))}
                </Card>
            ) : null}
            <Button label={t('receipt.dismiss')} kind="quiet" onPress={leaveOut} />
        </>
    );
}

const DOUBLE_TAP_MS = 400;
let lastYes = 0;

/** One product to ask about: what it is and what it is for. */
function AskItem({ item, similar, proposal }: { item: PendingItem; similar?: Food; proposal?: Proposal }) {
    const { colors } = useTheme();
    const [chosen, setChosen] = useState<ShopUse | null>(null);
    const best = proposal?.proposed ?? undefined;
    const guess: ShopUse = item.match.kind === 'similar' ? item.match.use : best ? guessUse(best) : 'cook';
    const use = chosen ?? guess;
    const name = similar?.name ?? best?.name;
    const detail = similar ? foodDetail(similar) : best ? `${t(`state.${best.state}`)} · ${t('common.kcalPer100', { kcal: formatNumber(best.kcal), protein: formatNumber(best.protein, best.protein % 1 ? 1 : 0) })}` : null;
    const yes = () => {
        // The next product takes this one's place under the finger: a double tap must not accept it too.
        if (Date.now() - lastYes < DOUBLE_TAP_MS) return;
        lastYes = Date.now();
        if (similar) linkFood(item, similar, use);
        else if (best) linkSuggestion(item, best, use);
    };

    return (
        <Card style={{ gap: spacing.m }}>
            <View style={{ gap: 2 }}>
                <AppText variant="heading">{productName(item.product)}</AppText>
                <AppText variant="caption" secondary>
                    {boughtLabel(item)}
                </AppText>
            </View>
            <Chips options={shopUseOptions()} value={use} onChange={setChosen} />
            {name ? (
                <View style={{ gap: 2 }}>
                    <AppText>{t('receipt.isIt', { name })}</AppText>
                    <AppText variant="caption" secondary>
                        {detail}
                    </AppText>
                </View>
            ) : (
                <AppText secondary>{t('receipt.tellMe')}</AppText>
            )}
            {name ? <Button label={t('receipt.yes')} onPress={yes} /> : null}
            <View style={{ flexDirection: 'row', gap: spacing.s }}>
                <Button label={t(name ? 'receipt.other' : 'receipt.search')} kind={name ? 'quiet' : 'main'} style={{ flex: 1, paddingHorizontal: spacing.s }} onPress={() => choose(item, use)} />
                <Button label={t('receipt.scan')} kind="quiet" style={{ flex: 1, paddingHorizontal: spacing.s }} onPress={() => scan(item, use)} />
            </View>
            <Pressable accessibilityRole="button" onPress={() => ignoreProduct(db, item)} style={{ minHeight: TOUCH_TARGET, justifyContent: 'center', alignItems: 'center' }}>
                <AppText variant="label" style={{ color: colors.primaryText }}>
                    {t('receipt.ignore')}
                </AppText>
            </Pressable>
        </Card>
    );
}
