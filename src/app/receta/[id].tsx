import { router, useLocalSearchParams } from 'expo-router';
import { Image, View } from 'react-native';
import { AllergenNotice } from '../../components/AllergenNotice';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { FreezeBadge } from '../../components/FreezeBadge';
import { Header } from '../../components/Header';
import { Divider, ListRow } from '../../components/ListRow';
import { NutrientsCard } from '../../components/NutrientsCard';
import { Screen } from '../../components/Screen';
import { db } from '../../db/client';
import { useDbQuery } from '../../db/useDbQuery';
import { portionByFraction } from '../../domain/nutrition/batch';
import { amountLabel } from '../../domain/nutrition/liquid';
import { t } from '../../i18n';
import { deleteRecipePhoto } from '../../media/recipePhotos';
import { checkFoods } from '../../repositories/allergens';
import { deleteRecipe, getRecipe } from '../../repositories/recipes';
import { useBatchDraft, useRecipeDraft } from '../../store/batchDraft';
import { showDialog } from '../../store/dialog';
import { radius, spacing, useTheme } from '../../theme/theme';

const dmy = (date: string) => date.split('-').reverse().join('/');

export default function RecipeDetail() {
    const { colors } = useTheme();
    const { id } = useLocalSearchParams<{ id: string }>();
    const recipe = useDbQuery((d) => getRecipe(d, Number(id)));
    const findings = useDbQuery((d) => (recipe ? checkFoods(d, recipe.ingredients.map((i) => i.foodId)) : []));
    if (!recipe) return <Screen pushed><Header title={t('recipes.title')} /></Screen>;

    const last = recipe.lastBatch;
    const cook = () => {
        useBatchDraft.getState().startFromRecipe({ id: recipe.id, name: recipe.name, portions: last?.portions ?? null, ingredients: recipe.ingredients });
        router.push('/lote-nuevo');
    };
    const edit = () => {
        useRecipeDraft.getState().load(recipe);
        router.push('/receta-editar');
    };
    const confirmDelete = () =>
        showDialog(t('recipe.deleteTitle', { name: recipe.name }), t('recipe.deleteBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('common.delete'),
                style: 'destructive',
                onPress: () => {
                    deleteRecipe(db, recipe.id);
                    deleteRecipePhoto(recipe.photoUri);
                    router.back();
                },
            },
        ]);

    return (
        <Screen pushed footer={<Button label={t('recipe.cook')} onPress={cook} />}>
            <Header title={recipe.name} />
            {recipe.photoUri ? <Image source={{ uri: recipe.photoUri }} accessibilityIgnoresInvertColors style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.l, backgroundColor: colors.line }} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s }}>
                <FreezeBadge freezes={recipe.freezes} />
                <AppText secondary>{recipe.timesCooked ? t(recipe.timesCooked === 1 ? 'recipe.timesCookedOne' : 'recipe.timesCooked', { n: recipe.timesCooked, date: dmy(last!.cookedOn) }) : t('recipe.neverCooked')}</AppText>
            </View>
            <AllergenNotice findings={findings} />
            {recipe.notes ? (
                <Card>
                    <AppText>{recipe.notes}</AppText>
                </Card>
            ) : null}

            {last?.portions ? <NutrientsCard title={last.portions === 1 ? t('recipe.lastPerPortionOne') : t('recipe.lastPerPortion', { n: last.portions })} n={portionByFraction(last.total, last.portions)} /> : null}

            <Card style={{ paddingVertical: 4 }}>
                <AppText variant="heading" style={{ paddingTop: spacing.s }}>
                    {t('recipe.usualAmounts')}
                </AppText>
                {recipe.ingredients.map((i, n) => (
                    <View key={n}>
                        {n > 0 ? <Divider /> : null}
                        <ListRow title={i.name} right={<AppText variant="label" style={{ fontVariant: ['tabular-nums'] }}>{amountLabel(i.rawGrams, i.density)}</AppText>} />
                    </View>
                ))}
            </Card>
            <NutrientsCard title={t('recipe.total')} n={recipe.total} />
            <AppText variant="caption" secondary>
                {t('recipe.cookHint')}
            </AppText>
            {last ? <Button label={t('recipe.lastBatch')} kind="quiet" onPress={() => router.push({ pathname: '/lote/[id]', params: { id: last.id } })} /> : null}
            <Button label={t('recipe.edit')} kind="quiet" onPress={edit} />
            <Button label={t('common.delete')} kind="danger" onPress={confirmDelete} />
        </Screen>
    );
}
