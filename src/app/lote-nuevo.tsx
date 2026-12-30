import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Check } from '../components/Check';
import { Chips } from '../components/Chips';
import { confirmAllergens } from '../components/confirmAllergens';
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
import { amountLabel } from '../domain/nutrition/liquid';
import { goesAfter } from '../domain/recipes/summary';
import { partOf } from '../domain/recipes/lines';
import { t } from '../i18n';
import { checkFoods } from '../repositories/allergens';
import { createBatch } from '../repositories/batches';
import { getRecipe, setRecipeAmounts } from '../repositories/recipes';
import { draftGrams, useBatchDraft, type DraftOffer } from '../store/batchDraft';
import { spacing, useTheme } from '../theme/theme';

const FACTORS = [0.5, 1, 1.5, 2];

/** "20 g", or how the recipe writes it: "2 hojas", "2 hojas ×2" in a double batch. */
function offerDetail(o: DraftOffer, scale: number): string | null {
    if (o.weighed) return amountLabel(o.weighed.rawGrams, o.weighed.density);
    if (!o.measure || scale === 1 || goesAfter(o.measure)) return o.measure;
    return `${o.measure} ×${String(scale).replace('.', ',')}`;
}

/** Raw ingredients plus the total cooked weight; every portion is worked out from them. */
export default function NewBatch() {
    const { colors } = useTheme();
    const draft = useBatchDraft();
    const recipe = useDbQuery((d) => (draft.recipeId ? getRecipe(d, draft.recipeId) : undefined));
    const [keepInRecipe, setKeepInRecipe] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const ingredients = draft.ingredients.map((i) => ({ ...i, grams: draftGrams(i) }));
    const valid = ingredients.filter((i) => i.grams && i.grams > 0);
    const total = valid.length ? batchTotal(valid.map((i) => ({ rawGrams: i.grams!, per100g: i }))) : null;
    const cooked = parseDecimal(draft.cookedGrams);
    const portions = draft.portions.trim() ? Number(draft.portions) : null;
    const portionsValid = portions == null || (Number.isInteger(portions) && portions > 0);

    const isIn = (o: DraftOffer) => (o.weighed ? draft.ingredients.some((i) => i.offer === o.key) : o.on);
    const extras = draft.offers.filter((o) => !o.weighed && o.on);
    const toggle = (o: DraftOffer) => {
        const go = () => draft.toggleOffer(o.key);
        // Taking something out needs no yes; putting it in is like adding any ingredient.
        if (isIn(o)) return go();
        confirmAllergens(checkFoods(db, [partOf(o)]), o.name, go);
    };

    // A double batch doubles every amount of the recipe; the user can still fine-tune each one.
    const scaleTo = (f: number) => {
        if (!recipe) return;
        const picked = new Map(draft.offers.map((o) => [o.key, isIn(o)]));
        useBatchDraft.getState().startFromRecipe({ id: recipe.id, name: draft.name, portions: portions, ingredients: recipe.ingredients }, f);
        // What was ticked or taken off stays so: only the amounts start again.
        for (const o of useBatchDraft.getState().offers) if (picked.has(o.key) && picked.get(o.key) !== (!o.weighed && o.on)) useBatchDraft.getState().toggleOffer(o.key);
        if (draft.cookedGrams) useBatchDraft.getState().setCookedGrams(draft.cookedGrams);
    };

    const save = () => {
        if (!draft.name.trim() || valid.length === 0 || valid.length !== ingredients.length || !cooked || !portionsValid) return setError(t('batchNew.errorRequired'));
        const amounts = valid.map((i) => ({ foodId: i.foodId, rawGrams: i.grams!, optional: !!i.offer }));
        const keep = !!draft.recipeId && keepInRecipe;
        // Kept in the recipe, these amounts are the recipe itself, not that many times it.
        const id = createBatch(db, { name: draft.name, cookedGrams: cooked, portions, cookedOn: localDate(), recipeId: draft.recipeId, recipeScale: keep ? 1 : draft.recipeScale, ingredients: amounts, extras });
        if (keep) setRecipeAmounts(db, draft.recipeId!, amounts, draft.recipeScale);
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
                    <Chips options={FACTORS.map((f) => ({ value: f, label: `×${String(f).replace('.', ',')}` }))} value={draft.recipeScale} onChange={scaleTo} />
                    <AppText variant="caption" secondary>
                        {t('batchNew.variationHint')}
                    </AppText>
                </View>
            ) : null}

            <IngredientEditor draft={draft} unweighed={extras.map(partOf)} />
            {[true, false].map((optional) => {
                const offers = draft.offers.filter((o) => o.optional === optional);
                if (!offers.length) return null;
                return (
                    <Card key={String(optional)}>
                        <AppText variant="heading">{t(optional ? 'batchNew.optional' : 'batchNew.unweighed')}</AppText>
                        <AppText variant="caption" secondary>
                            {t(optional ? 'batchNew.optionalHint' : 'batchNew.unweighedHint')}
                        </AppText>
                        {offers.map((o) => (
                            <Check key={o.key} label={o.name} detail={offerDetail(o, draft.recipeScale)} checked={isIn(o)} onToggle={() => toggle(o)} />
                        ))}
                    </Card>
                );
            })}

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
                <Check label={t('batchNew.keepInRecipe')} checked={keepInRecipe} onToggle={() => setKeepInRecipe((k) => !k)} />
            ) : null}

            {total ? <NutrientsCard title={t('batchNew.total')} n={total} /> : null}
            {total && portions && portionsValid ? <NutrientsCard title={t('batch.perPortion')} n={portionByFraction(total, portions)} /> : null}
            {error ? <AppText style={{ color: colors.overText }}>{error}</AppText> : null}
        </Screen>
    );
}
