import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alertLabel } from '../components/allergenLabels';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { foodDetail } from '../components/FoodList';
import { Header } from '../components/Header';
import { linkFood, linkSuggestion } from '../components/linkPurchase';
import { Divider, ListRow } from '../components/ListRow';
import { boughtLabel, shopUseOptions } from '../components/purchaseLabels';
import { useDbQuery } from '../db/useDbQuery';
import { formatNumber } from '../domain/common/numbers';
import { productName, rawFirst, searchNames } from '../domain/shopping/purchases';
import { deviceLanguage, t } from '../i18n';
import { checkEach } from '../repositories/allergens';
import { ownFoodsLike, searchFoods, type Food } from '../repositories/foods';
import { COFID_ATTRIBUTION, suggestForNames, type Suggestion } from '../sources/cofid';
import { usePurchaseLink } from '../store/purchaseLink';
import { spacing, useTheme } from '../theme/theme';

type Row = { key: string } & ({ kind: 'food'; food: Food } | { kind: 'table'; suggestion: Suggestion });

/**
 * Says which food a product of a receipt is: one of the user's, one of the
 * tables, the pack's barcode, or a new one from its label. Before typing it
 * shows the closest to the product's name.
 */
export default function PickFoodForPurchase() {
    const { colors } = useTheme();
    const { item, use, setUse } = usePurchaseLink();
    const [query, setQuery] = useState('');
    const typed = query.trim();
    const names = item ? searchNames(item.product) : [];
    const own = useDbQuery((d) => (typed ? searchFoods(d, typed, 20) : ownFoodsLike(d, names, 4)));
    // Deferred, so typing never waits for the search in the tables.
    const looked = useDeferredValue(typed || names.join('\n'));
    const tables = useMemo(() => (looked ? suggestForNames(looked.split('\n'), deviceLanguage(), 12).foods : []), [looked]);
    const ordered = use === 'cook' ? rawFirst(tables) : tables;
    const allergens = useDbQuery((d) => checkEach(d, own.map((f) => f.id)));
    const shown = new Set(own.map((f) => f.genericKey));
    const rows: Row[] = [
        ...own.map((food): Row => ({ key: `food:${food.id}`, kind: 'food', food })),
        ...ordered.filter((s) => !s.genericKey || !shown.has(s.genericKey)).map((suggestion): Row => ({ key: suggestion.id, kind: 'table', suggestion })),
    ];
    // Opened without a product (the system restored the screen): nothing to link.
    if (!item) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: spacing.m }}><Header title={t('receipt.pickTitle')} /></SafeAreaView>;

    const done = () => router.back();
    const pick = (row: Row) => (row.kind === 'food' ? linkFood(item, row.food, use, done) : linkSuggestion(item, row.suggestion, use, done));

    return (
        <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
                <View style={{ padding: spacing.m, paddingBottom: spacing.s, gap: spacing.m }}>
                    <Header title={productName(item.product)} />
                    <AppText variant="caption" secondary>
                        {boughtLabel(item)}
                    </AppText>
                    <Chips options={shopUseOptions()} value={use} onChange={setUse} />
                    <View style={{ flexDirection: 'row' }}>
                        <Field label={t('add.search')} placeholder={t('add.searchPlaceholder')} value={query} onChangeText={setQuery} autoCorrect={false} />
                    </View>
                </View>
                <FlatList
                    data={rows}
                    keyExtractor={(r) => r.key}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ paddingHorizontal: spacing.m, paddingBottom: spacing.m }}
                    ItemSeparatorComponent={Divider}
                    renderItem={({ item: row }) =>
                        row.kind === 'food' ? (
                            <ListRow title={row.food.name} detail={foodDetail(row.food)} warning={alertLabel(allergens.get(row.food.id))} onPress={() => pick(row)} />
                        ) : (
                            <ListRow
                                title={row.suggestion.name}
                                detail={`${t(`state.${row.suggestion.state}`)} · ${t('common.kcalPer100', { kcal: formatNumber(row.suggestion.kcal), protein: formatNumber(row.suggestion.protein, row.suggestion.protein % 1 ? 1 : 0) })}`}
                                onPress={() => pick(row)}
                            />
                        )
                    }
                    ListHeaderComponent={
                        <AppText variant="caption" secondary style={{ paddingVertical: spacing.s }}>
                            {t('receipt.pickHint')}
                        </AppText>
                    }
                    ListEmptyComponent={
                        <AppText secondary style={{ paddingVertical: spacing.s }}>
                            {t('receipt.noneFound')}
                        </AppText>
                    }
                    ListFooterComponent={
                        rows.some((r) => r.kind === 'table' && r.suggestion.source === 'cofid') ? (
                            <AppText variant="caption" secondary style={{ paddingVertical: spacing.s }}>
                                {COFID_ATTRIBUTION}
                            </AppText>
                        ) : undefined
                    }
                />
                <View style={{ flexDirection: 'row', gap: spacing.s, paddingHorizontal: spacing.m, paddingBottom: spacing.m, paddingTop: spacing.s }}>
                    <Button label={t('receipt.scan')} style={{ flex: 1, paddingHorizontal: spacing.s }} onPress={() => router.replace({ pathname: '/escanear', params: { for: 'link' } })} />
                    <Button label={t('add.newFood')} kind="quiet" style={{ flex: 1, paddingHorizontal: spacing.s }} onPress={() => router.replace({ pathname: '/alimento-nuevo', params: { name: typed || productName(item.product), for: 'link' } })} />
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
