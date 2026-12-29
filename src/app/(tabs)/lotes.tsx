import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Image, Pressable, View } from 'react-native';
import { alertLabel } from '../../components/allergenLabels';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { FreezeBadge } from '../../components/FreezeBadge';
import { PurchaseBanner } from '../../components/PurchaseBanner';
import { Screen } from '../../components/Screen';
import { useDbQuery } from '../../db/useDbQuery';
import { formatNumber } from '../../domain/common/numbers';
import { per100gCooked, rounded } from '../../domain/nutrition/batch';
import { t } from '../../i18n';
import { checkDishes } from '../../repositories/allergens';
import { listActiveBatches, type BatchWithLeft } from '../../repositories/batches';
import { listRecipes, type RecipeSummary } from '../../repositories/recipes';
import { listShopping } from '../../repositories/shopping';
import { leftLabel } from '../../components/batchLabels';
import { useBatchDraft, useRecipeDraft } from '../../store/batchDraft';
import { radius, spacing, useTheme } from '../../theme/theme';

export default function Batches() {
    const batches = useDbQuery(listActiveBatches);
    const recipes = useDbQuery(listRecipes);
    const inBatches = useDbQuery((d) => checkDishes(d, 'batch', batches.map((b) => b.id)));
    const inRecipes = useDbQuery((d) => checkDishes(d, 'recipe', recipes.map((r) => r.id)));
    const shopCount = useDbQuery((d) => listShopping(d).length);
    return (
        <Screen>
            <AppText variant="title">{t('batches.title')}</AppText>
            <PurchaseBanner />
            {batches.length === 0 ? (
                <Card>
                    <AppText secondary>{t('batches.empty')}</AppText>
                </Card>
            ) : (
                batches.map((b) => <BatchCard key={b.id} batch={b} warning={alertLabel(inBatches.get(b.id), true)} />)
            )}
            <Button
                label={t('batches.new')}
                onPress={() => {
                    if (useBatchDraft.getState().recipeId) useBatchDraft.getState().reset();
                    router.push('/lote-nuevo');
                }}
            />
            <Button label={t('quick.button')} kind="quiet" onPress={() => router.push({ pathname: '/ingrediente', params: { for: 'quick' } })} />
            <Button label={shopCount > 0 ? t('shop.open', { n: shopCount }) : t('shop.scanAll')} kind="quiet" onPress={() => router.push(shopCount > 0 ? '/compra' : '/escanear-compra')} />

            <AppText variant="title" style={{ marginTop: spacing.m }}>
                {t('recipes.title')}
            </AppText>
            {recipes.length === 0 ? (
                <Card>
                    <AppText secondary>{t('recipes.empty')}</AppText>
                </Card>
            ) : (
                recipes.map((r) => <RecipeCard key={r.id} recipe={r} warning={alertLabel(inRecipes.get(r.id), true)} />)
            )}
            <Button
                label={t('recipes.new')}
                kind="quiet"
                onPress={() => {
                    // An unsaved new recipe is picked up again; one being edited is not a new one.
                    if (useRecipeDraft.getState().id) useRecipeDraft.getState().reset();
                    router.push('/receta-editar');
                }}
            />
        </Screen>
    );
}

function RecipeCard({ recipe, warning }: { recipe: RecipeSummary; warning: string | null }) {
    const { colors } = useTheme();
    const detail = recipe.lastCookedOn ? t('recipes.lastCooked', { date: recipe.lastCookedOn.split('-').reverse().join('/') }) : recipe.ingredientCount === 1 ? t('recipes.ingredientsOne') : t('recipes.ingredients', { n: recipe.ingredientCount });
    return (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/receta/[id]', params: { id: recipe.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Card style={{ flexDirection: 'row', gap: spacing.m, alignItems: 'center' }}>
                {recipe.photoUri ? (
                    <Image source={{ uri: recipe.photoUri }} accessibilityIgnoresInvertColors style={{ width: 64, height: 64, borderRadius: radius.m, backgroundColor: colors.line }} />
                ) : (
                    <View style={{ width: 64, height: 64, borderRadius: radius.m, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="restaurant-outline" size={26} color={colors.primaryText} />
                    </View>
                )}
                <View style={{ flex: 1, gap: 4 }}>
                    <AppText variant="heading" numberOfLines={2}>
                        {recipe.name}
                    </AppText>
                    <AppText variant="caption" secondary>
                        {detail}
                    </AppText>
                    {warning ? (
                        <AppText variant="caption" style={{ color: colors.overText }}>
                            {warning}
                        </AppText>
                    ) : null}
                    <FreezeBadge freezes={recipe.freezes} />
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </Card>
        </Pressable>
    );
}

function BatchCard({ batch, warning }: { batch: BatchWithLeft; warning: string | null }) {
    const { colors } = useTheme();
    const per100 = rounded(per100gCooked(batch, batch.cookedGrams));
    const left = batch.cookedGrams > 0 ? batch.leftGrams / batch.cookedGrams : 0;
    return (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/lote/[id]', params: { id: batch.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Card style={{ gap: spacing.s }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.s }}>
                    <AppText variant="heading" style={{ flex: 1 }}>
                        {batch.name}
                    </AppText>
                    <AppText variant="label" style={{ color: colors.onTargetText }}>
                        {leftLabel(batch)}
                    </AppText>
                </View>
                <View style={{ height: 8, borderRadius: radius.round, backgroundColor: colors.onTargetSoft, overflow: 'hidden' }}>
                    <View style={{ width: `${left * 100}%`, height: '100%', borderRadius: radius.round, backgroundColor: colors.onTargetFill }} />
                </View>
                <AppText variant="caption" secondary>
                    {t('common.kcalPer100', { kcal: formatNumber(per100.kcal), protein: per100.protein })}
                </AppText>
                {warning ? (
                    <AppText variant="caption" style={{ color: colors.overText }}>
                        {warning}
                    </AppText>
                ) : null}
            </Card>
        </Pressable>
    );
}
