import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { IngredientEditor } from '../components/IngredientEditor';
import { NutrientsCard } from '../components/NutrientsCard';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { localDate } from '../domain/common/dates';
import { parseDecimal } from '../domain/common/numbers';
import { batchTotal, portionByFraction } from '../domain/nutrition/batch';
import { scaleAmounts } from '../domain/nutrition/recipe';
import { t } from '../i18n';
import { createBatch } from '../repositories/batches';
import { getRecipe, setRecipeAmounts } from '../repositories/recipes';
import { useBatchDraft } from '../store/batchDraft';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';

const FACTORS = [0.5, 1, 1.5, 2];

/** Raw ingredients plus the total cooked weight; every portion is worked out from them. */
export default function NewBatch() {
    const { colors } = useTheme();
    const draft = useBatchDraft();
    const recipe = useDbQuery((d) => (draft.recipeId ? getRecipe(d, draft.recipeId) : undefined));
    const [factor, setFactor] = useState(1);
    const [keepInRecipe, setKeepInRecipe] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const ingredients = draft.ingredients.map((i) => ({ ...i, grams: parseDecimal(i.rawGrams) }));
    const valid = ingredients.filter((i) => i.grams && i.grams > 0);
    const total = valid.length ? batchTotal(valid.map((i) => ({ rawGrams: i.grams!, per100g: i }))) : null;
    const cooked = parseDecimal(draft.cookedGrams);
    const portions = draft.portions.trim() ? Number(draft.portions) : null;
    const portionsValid = portions == null || (Number.isInteger(portions) && portions > 0);

    // A double batch doubles every amount of the recipe; the user can still fine-tune each one.
    const scaleTo = (f: number) => {
        if (!recipe) return;
        setFactor(f);
        useBatchDraft.getState().startFromRecipe({ id: recipe.id, name: draft.name, portions: portions, ingredients: scaleAmounts(recipe.ingredients, f) });
        if (draft.cookedGrams) useBatchDraft.getState().setCookedGrams(draft.cookedGrams);
    };

    const save = () => {
        if (!draft.name.trim() || valid.length === 0 || valid.length !== ingredients.length || !cooked || !portionsValid) return setError(t('batchNew.errorRequired'));
        const amounts = valid.map((i) => ({ foodId: i.foodId, rawGrams: i.grams! }));
        const id = createBatch(db, { name: draft.name, cookedGrams: cooked, portions, cookedOn: localDate(), recipeId: draft.recipeId, ingredients: amounts });
        if (draft.recipeId && keepInRecipe) setRecipeAmounts(db, draft.recipeId, amounts);
        draft.reset();
        router.replace({ pathname: '/lote/[id]', params: { id } });
    };

    return (
        <Screen pushed footer={<Button label={t('batchNew.save')} onPress={save} />}>
            <Header title={recipe ? t('batchNew.fromRecipe') : t('batchNew.title')} />
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('batchNew.name')} placeholder={t('batchNew.namePlaceholder')} value={draft.name} onChangeText={draft.setName} />
            </View>

            {recipe ? (
                <View style={{ gap: spacing.xs }}>
                    <AppText variant="label" secondary>
                        {t('batchNew.scale')}
                    </AppText>
                    <Chips options={FACTORS.map((f) => ({ value: f, label: `×${String(f).replace('.', ',')}` }))} value={factor} onChange={scaleTo} />
                    <AppText variant="caption" secondary>
                        {t('batchNew.variationHint')}
                    </AppText>
                </View>
            ) : null}

            <IngredientEditor draft={draft} target="batch" />

            <View style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('batchNew.cooked')} suffix="g" numeric value={draft.cookedGrams} onChangeText={draft.setCookedGrams} placeholder="2000" />
                </View>
                <AppText variant="caption" secondary>
                    {t('batchNew.cookedHint')}
                </AppText>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.m }}>
                <Field label={t('batchNew.portions')} keyboardType="number-pad" value={draft.portions} onChangeText={draft.setPortions} placeholder="5" />
                <View style={{ flex: 1 }} />
            </View>

            {recipe ? (
                <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: keepInRecipe }}
                    onPress={() => setKeepInRecipe((k) => !k)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s, minHeight: TOUCH_TARGET }}
                >
                    <Ionicons name={keepInRecipe ? 'checkbox' : 'square-outline'} size={24} color={keepInRecipe ? colors.primaryText : colors.textSecondary} />
                    <AppText style={{ flex: 1 }}>{t('batchNew.keepInRecipe')}</AppText>
                </Pressable>
            ) : null}

            {total ? <NutrientsCard title={t('batchNew.total')} n={total} /> : null}
            {total && portions && portionsValid ? <NutrientsCard title={t('batch.perPortion')} n={portionByFraction(total, portions)} /> : null}
            {error ? <AppText style={{ color: colors.overText }}>{error}</AppText> : null}
        </Screen>
    );
}
