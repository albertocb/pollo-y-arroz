import { router, useLocalSearchParams } from 'expo-router';
import { Image, View } from 'react-native';
import { AllergenNotice } from '../../components/AllergenNotice';
import { AppText } from '../../components/AppText';
import { leftLabel } from '../../components/batchLabels';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Header } from '../../components/Header';
import { Divider, ListRow } from '../../components/ListRow';
import { NutrientsCard } from '../../components/NutrientsCard';
import { Screen } from '../../components/Screen';
import { db } from '../../db/client';
import { useDbQuery } from '../../db/useDbQuery';
import { formatNumber } from '../../domain/common/numbers';
import { per100gCooked, portionByFraction } from '../../domain/nutrition/batch';
import { amountLabel } from '../../domain/nutrition/liquid';
import { t } from '../../i18n';
import { changesFromRecipe, scaleAmounts, type Change } from '../../domain/nutrition/recipe';
import { countedLines } from '../../domain/recipes/lines';
import { batchParts, checkFoods } from '../../repositories/allergens';
import { finishBatch, getBatch } from '../../repositories/batches';
import { getRecipe, recipeFromBatch } from '../../repositories/recipes';
import { showDialog } from '../../store/dialog';
import { radius, spacing, useTheme } from '../../theme/theme';

function changeLabel(c: Change, density?: number | null): string {
    if (c.kind === 'added') return t('batch.changeAdded', { amount: amountLabel(c.batchGrams, density) });
    if (c.kind === 'left_out') return t('batch.changeLeftOut', { amount: amountLabel(c.recipeGrams, density) });
    return t(c.kind === 'more' ? 'batch.changeMore' : 'batch.changeLess', { amount: amountLabel(c.batchGrams, density), recipe: amountLabel(c.recipeGrams, density) });
}

export default function BatchDetail() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { colors } = useTheme();
    const batch = useDbQuery((d) => getBatch(d, Number(id)));
    const recipe = useDbQuery((d) => (batch?.recipe ? getRecipe(d, batch.recipe.id) : undefined));
    const findings = useDbQuery((d) => (batch ? checkFoods(d, batchParts(d, batch.id)) : []));
    if (!batch) return <Screen pushed><Header title={t('batches.title')} /></Screen>;

    const [y, m, d] = batch.cookedOn.split('-');
    const confirmFinish = () =>
        showDialog(t('batch.finish'), t('batch.finishBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('batch.finish'),
                onPress: () => {
                    finishBatch(db, batch.id);
                    router.back();
                },
            },
        ]);

    const densityOf = (foodId: number) => [...batch.ingredients, ...(recipe?.ingredients ?? [])].find((i) => i.foodId === foodId)?.density;
    // Compared with the recipe at the size this batch was cooked: ×1.5 alone is no change.
    const changes = recipe ? changesFromRecipe(scaleAmounts(countedLines(recipe.ingredients), batch.recipeScale), batch.ingredients) : [];

    return (
        <Screen pushed footer={batch.leftGrams > 0 ? <Button label={t('batch.eat')} onPress={() => router.push({ pathname: '/registrar', params: { batchId: batch.id } })} /> : undefined}>
            <Header title={batch.name} />
            {batch.recipe?.photoUri ? <Image source={{ uri: batch.recipe.photoUri }} accessibilityIgnoresInvertColors style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.l, backgroundColor: colors.line }} /> : null}
            <AppText secondary>
                {t('batch.cookedOn', { date: `${d}/${m}/${y}` })} · {leftLabel(batch)}
            </AppText>
            <AllergenNotice findings={findings} />
            {batch.portions ? <NutrientsCard title={t('batch.perPortion')} n={portionByFraction(batch, batch.portions)} /> : null}
            <NutrientsCard title={t('batch.per100')} n={per100gCooked(batch, batch.cookedGrams)} />
            <Card style={{ paddingVertical: 4 }}>
                <AppText variant="heading" style={{ paddingTop: spacing.s }}>
                    {t('batch.ingredients')}
                </AppText>
                {batch.ingredients.map((i, n) => (
                    <View key={n}>
                        {n > 0 ? <Divider /> : null}
                        <ListRow title={i.name} right={<AppText variant="label" style={{ fontVariant: ['tabular-nums'] }}>{amountLabel(i.rawGrams, i.density)}</AppText>} />
                    </View>
                ))}
                {batch.extras.length ? (
                    <AppText variant="caption" secondary style={{ paddingVertical: spacing.s }}>
                        {t('batch.unweighed', { names: batch.extras.map((e) => e.name).join(', ') })}
                    </AppText>
                ) : null}
            </Card>
            {recipe ? (
                <Card style={{ paddingVertical: 4 }}>
                    <AppText variant="heading" style={{ paddingTop: spacing.s }}>
                        {batch.recipeScale === 1 ? t('batch.changes') : t('batch.changesScaled', { scale: formatNumber(batch.recipeScale, batch.recipeScale % 1 ? 1 : 0) })}
                    </AppText>
                    {changes.length === 0 ? (
                        <AppText secondary style={{ paddingVertical: spacing.s }}>
                            {t('batch.noChanges')}
                        </AppText>
                    ) : (
                        changes.map((c, n) => (
                            <View key={c.foodId}>
                                {n > 0 ? <Divider /> : null}
                                <ListRow title={c.name} detail={changeLabel(c, densityOf(c.foodId))} />
                            </View>
                        ))
                    )}
                </Card>
            ) : null}
            <NutrientsCard title={t('batch.whole', { grams: formatNumber(batch.cookedGrams) })} n={batch} />
            {batch.recipe ? (
                <Button label={t('batch.openRecipe', { name: batch.recipe.name })} kind="quiet" onPress={() => router.push({ pathname: '/receta/[id]', params: { id: batch.recipe!.id } })} />
            ) : (
                <Button
                    label={t('batch.saveAsRecipe')}
                    kind="quiet"
                    onPress={() => {
                        const recipeId = recipeFromBatch(db, batch.id);
                        router.push({ pathname: '/receta/[id]', params: { id: recipeId } });
                    }}
                />
            )}
            <Button label={t('batch.finish')} kind="quiet" onPress={confirmFinish} />
        </Screen>
    );
}
