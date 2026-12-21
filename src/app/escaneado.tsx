import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chips } from '../components/Chips';
import { foodDetail } from '../components/FoodList';
import { Header } from '../components/Header';
import { Divider, ListRow } from '../components/ListRow';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { t } from '../i18n';
import { getFood, type Food } from '../repositories/foods';
import { getRecipe, recipesWithFood } from '../repositories/recipes';
import { addToDraft, useBatchDraft, type PickedFood } from '../store/batchDraft';
import { SCAN_DESTINATIONS, useScanPrefs, type ScanDestination } from '../store/scanPrefs';
import { spacing } from '../theme/theme';

const picked = (f: Food): PickedFood => ({ foodId: f.id, name: f.name, state: f.state, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, fiber: f.fiber });

/**
 * What a product scanned from Add is for. Most of a weekly shop goes into
 * batches, so "to cook" comes marked (Profile can change it) and eating it
 * now has to be picked on purpose. The product is already saved on the
 * phone either way, so it is found next time without the network.
 */
export default function Scanned() {
    const params = useLocalSearchParams<{ foodId: string; packGrams?: string }>();
    const foodId = Number(params.foodId);
    const food = useDbQuery((d) => getFood(d, foodId));
    const recipes = useDbQuery((d) => recipesWithFood(d, foodId).slice(0, 3));
    const draft = useBatchDraft();
    const [destination, setDestination] = useState<ScanDestination>(() => useScanPrefs.getState().destination);

    if (!food) return <Screen pushed><Header title={t('scan.productTitle')} /></Screen>;

    const inProgress = draft.ingredients.length > 0;
    // Starting another batch replaces the one being written: ask before throwing it away.
    const replacingDraft = (go: () => void) => {
        if (!inProgress) return go();
        Alert.alert(t('scanned.replaceTitle'), t('scanned.replaceBody', { name: draft.name.trim() || t('scanned.unnamed') }), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('scanned.replace'), style: 'destructive', onPress: go },
        ]);
    };

    const addToCurrent = () => {
        addToDraft('batch', picked(food));
        router.replace('/lote-nuevo');
    };
    const anotherBatchOf = (recipeId: number) =>
        replacingDraft(() => {
            const recipe = getRecipe(db, recipeId);
            if (!recipe) return;
            useBatchDraft.getState().startFromRecipe({ id: recipe.id, name: recipe.name, portions: recipe.lastBatch?.portions ?? null, ingredients: recipe.ingredients });
            router.replace('/lote-nuevo');
        });
    const newBatch = () =>
        replacingDraft(() => {
            useBatchDraft.getState().reset();
            addToDraft('batch', picked(food));
            router.replace('/lote-nuevo');
        });
    const quickBatch = () => router.replace({ pathname: '/lote-rapido', params: { foodId: food.id, packGrams: params.packGrams } });

    const rows: { key: string; title: string; detail: string; onPress: () => void }[] = [];
    if (inProgress) rows.push({ key: 'current', title: t('scanned.addToCurrent', { name: draft.name.trim() || t('scanned.unnamed') }), detail: t('scanned.addToCurrentDetail'), onPress: addToCurrent });
    for (const r of recipes) rows.push({ key: `recipe-${r.id}`, title: t('scanned.another', { name: r.name }), detail: t('scanned.anotherDetail'), onPress: () => anotherBatchOf(r.id) });
    rows.push({ key: 'quick', title: t('scanned.quick'), detail: t('scanned.quickDetail'), onPress: quickBatch });
    rows.push({ key: 'new', title: t('scanned.newBatch'), detail: t('scanned.newBatchDetail'), onPress: newBatch });

    // Pushed, not replaced: going back from logging returns here, in case the wrong option was picked.
    let footer = null;
    if (destination === 'eat') footer = <Button label={t('scanned.log')} onPress={() => router.push({ pathname: '/registrar', params: { foodId: food.id } })} />;
    else if (destination === 'save') footer = <Button label={t('scanned.done')} onPress={() => router.back()} />;

    return (
        <Screen pushed footer={footer}>
            <Header title={food.name} />
            <AppText secondary>{foodDetail(food)}</AppText>

            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('scanned.question')}
                </AppText>
                <Chips options={SCAN_DESTINATIONS.map((d) => ({ value: d, label: t(`scanDestination.${d}`) }))} value={destination} onChange={setDestination} />
            </View>

            {destination === 'cook' ? (
                <Card style={{ paddingVertical: 4 }}>
                    {rows.map((r, i) => (
                        <View key={r.key}>
                            {i > 0 ? <Divider /> : null}
                            <ListRow title={r.title} detail={r.detail} onPress={r.onPress} />
                        </View>
                    ))}
                </Card>
            ) : null}
            {destination === 'eat' ? (
                <AppText variant="caption" secondary>
                    {t('scanned.eatHint')}
                </AppText>
            ) : null}
            {destination === 'save' ? (
                <AppText variant="caption" secondary>
                    {t('scanned.saveHint')}
                </AppText>
            ) : null}
        </Screen>
    );
}
