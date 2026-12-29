import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { alertLabel } from './allergenLabels';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { Field } from './Field';
import { dayName } from './dayName';
import { FoodList } from './FoodList';
import { Header } from './Header';
import { Divider, ListRow } from './ListRow';
import { PurchaseBanner } from './PurchaseBanner';
import { Screen } from './Screen';
import { leftLabel } from './batchLabels';
import { useDbQuery } from '../db/useDbQuery';
import { t } from '../i18n';
import { checkDishes } from '../repositories/allergens';
import { listActiveBatches } from '../repositories/batches';
import { recentFoods, searchFoods } from '../repositories/foods';
import { listShopping } from '../repositories/shopping';

/** When what is added belongs to an earlier day, reviewed from its meal. */
export type PastMeal = { date: string; meal: string };

/** Everything that can be logged: batches, recent and searched foods, a barcode or a new food. */
export function AddFood({ past }: { past?: PastMeal }) {
    const [query, setQuery] = useState('');
    const searching = query.trim().length > 0;
    const results = useDbQuery((d) => (searching ? searchFoods(d, query) : []));
    const recent = useDbQuery((d) => (searching ? [] : recentFoods(d)));
    // Clear the search on the way out, so the batches and recents are back next time.
    const open = (params: { foodId: number } | { batchId: number }) => {
        setQuery('');
        router.push({ pathname: '/registrar', params: { ...params, ...past } });
    };
    const batches = useDbQuery((d) => (searching ? [] : listActiveBatches(d).filter((b) => b.leftGrams > 0)));
    const toEat = useDbQuery((d) => (searching ? [] : listShopping(d, 'eat')));
    const allergens = useDbQuery((d) => checkDishes(d, 'batch', batches.map((b) => b.id)));

    return (
        <Screen pushed={!!past}>
            {past ? <Header title={t('add.pastTitle', { date: dayName(past.date) })} /> : <AppText variant="title">{t('add.title')}</AppText>}
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('add.search')} placeholder={t('add.searchPlaceholder')} value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" />
            </View>
            {searching ? null : (
                <>
                    {past ? null : <PurchaseBanner />}
                    <Button
                        label={t('add.scan')}
                        onPress={() => router.push({ pathname: '/escanear', params: past ? { for: 'log', ...past } : { for: 'choose' } })}
                    />
                    {past ? null : <Button label={t('shop.scanAll')} kind="quiet" onPress={() => router.push('/escanear-compra')} />}
                </>
            )}

            {searching ? (
                <>
                    <FoodList foods={results} onPick={(f) => open({ foodId: f.id })} />
                    {results.length === 0 ? <AppText secondary>{t('add.noResults')}</AppText> : null}
                </>
            ) : (
                <>
                    {batches.length > 0 ? (
                        <>
                            <AppText variant="heading">{t('add.batches')}</AppText>
                            <Card style={{ paddingVertical: 4 }}>
                                {batches.map((b, i) => (
                                    <View key={b.id}>
                                        {i > 0 ? <Divider /> : null}
                                        <ListRow
                                            title={b.name}
                                            detail={leftLabel(b)}
                                            warning={alertLabel(allergens.get(b.id), true)}
                                            onPress={() => open({ batchId: b.id })}
                                        />
                                    </View>
                                ))}
                            </Card>
                        </>
                    ) : null}
                    {toEat.length > 0 ? (
                        <>
                            <AppText variant="heading">{t('add.fromShop')}</AppText>
                            <FoodList foods={toEat} onPick={(f) => open({ foodId: f.id })} />
                        </>
                    ) : null}
                    {recent.length > 0 ? (
                        <>
                            <AppText variant="heading">{t('add.recent')}</AppText>
                            <FoodList foods={recent} onPick={(f) => open({ foodId: f.id })} />
                        </>
                    ) : null}
                    {batches.length === 0 && recent.length === 0 && toEat.length === 0 ? <AppText secondary>{t('add.hint')}</AppText> : null}
                </>
            )}
            <Button label={t('add.newFood')} kind="quiet" onPress={() => router.push({ pathname: '/alimento-nuevo', params: { name: query.trim(), ...past } })} />
        </Screen>
    );
}
