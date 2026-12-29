import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AllergenNotice } from '../components/AllergenNotice';
import { AmountField } from '../components/AmountField';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { confirmAllergens } from '../components/confirmAllergens';
import { Field } from '../components/Field';
import { foodDetail } from '../components/FoodList';
import { Header } from '../components/Header';
import { NutrientsCard } from '../components/NutrientsCard';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { localDate } from '../domain/common/dates';
import { parseDecimal } from '../domain/common/numbers';
import { batchTotal, portionByFraction, type BatchIngredient } from '../domain/nutrition/batch';
import { amountText, defaultUnit, toGrams, type AmountUnit } from '../domain/nutrition/liquid';
import { t } from '../i18n';
import { checkFoods } from '../repositories/allergens';
import { getFood, getGenericFood, setFoodPackGrams } from '../repositories/foods';
import { createQuickBatch } from '../repositories/recipes';
import { boughtPackGrams } from '../repositories/shopping';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';

const PORTIONS = [1, 2, 3, 4];

/**
 * A batch of one food and its oil, such as a tray of chicken breasts
 * grilled for two or three meals: the raw weight (the pack's, from Open
 * Food Facts or remembered from the last time), the oil, the cooked weight and the portions. Long
 * batches with many ingredients (chickpeas…) go through the full batch form.
 */
export default function QuickBatch() {
    const { colors } = useTheme();
    const params = useLocalSearchParams<{ foodId: string; packGrams?: string }>();
    const food = useDbQuery((d) => getFood(d, Number(params.foodId)));
    const oil = useDbQuery((d) => getGenericFood(d, 'olive_oil'));
    // The pack of this shop, when the receipt said how much it has.
    const bought = useDbQuery((d) => boughtPackGrams(d, Number(params.foodId)));
    const [name, setName] = useState<string | null>(null);
    // Until the user types, the raw weight is the pack's: just scanned, or saved with the food.
    const [typedRaw, setRawGrams] = useState<string | null>(null);
    const [unit, setUnit] = useState<AmountUnit>(() => defaultUnit(food?.density));
    const [withOil, setWithOil] = useState(true);
    const [oilGrams, setOilGrams] = useState('10');
    const [cookedGrams, setCookedGrams] = useState('');
    const [portions, setPortions] = useState(2);
    const [saveAsRecipe, setSaveAsRecipe] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const findings = useDbQuery((d) => (food ? checkFoods(d, withOil && oil ? [food.id, oil.id] : [food.id]) : []));

    if (!food) return <Screen pushed><Header title={t('quick.title')} /></Screen>;

    const inUnit = (grams: string | number | null | undefined) => (grams ? amountText(Number(grams), unit, food.density) : null);
    const savedPack = inUnit(bought ?? food.packGrams);
    const rawGrams = typedRaw ?? inUnit(params.packGrams) ?? savedPack ?? '';
    const batchName = name ?? food.name;
    const rawAmount = parseDecimal(rawGrams);
    const raw = rawAmount == null ? null : toGrams(rawAmount, unit, food.density);
    const oilG = withOil && oil ? parseDecimal(oilGrams) : null;
    const cooked = parseDecimal(cookedGrams);
    const parts: BatchIngredient[] = [];
    if (raw && raw > 0) parts.push({ rawGrams: raw, per100g: food });
    if (oil && oilG && oilG > 0) parts.push({ rawGrams: oilG, per100g: oil });
    const total = raw && raw > 0 ? batchTotal(parts) : null;

    const save = () => {
        if (!batchName.trim() || !raw || !(raw > 0) || !cooked || !(cooked > 0)) return setError(t('quick.errorRequired'));
        if (withOil && oil && oilGrams.trim() && oilG == null) return setError(t('quick.errorOil'));
        confirmAllergens(findings, batchName, () => store(raw, cooked));
    };
    const store = (raw: number, cooked: number) => {
        const { batchId } = createQuickBatch(db, {
            name: batchName,
            foodId: food.id,
            rawGrams: raw,
            oil: oil && oilG ? { foodId: oil.id, grams: oilG } : null,
            cookedGrams: cooked,
            portions,
            cookedOn: localDate(),
            saveAsRecipe,
        });
        // A food with no pack weight yet remembers this one for its next quick batch.
        if (!food.packGrams) setFoodPackGrams(db, food.id, raw);
        router.replace({ pathname: '/lote/[id]', params: { id: batchId } });
    };

    const checkbox = (checked: boolean, label: string, toggle: () => void) => (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={toggle} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s, minHeight: TOUCH_TARGET }}>
            <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? colors.primaryText : colors.textSecondary} />
            <AppText style={{ flex: 1 }}>{label}</AppText>
        </Pressable>
    );

    return (
        <Screen pushed footer={<Button label={t('quick.save')} onPress={save} />}>
            <Header title={t('quick.title')} />
            <AppText secondary>{foodDetail(food)}</AppText>
            <AllergenNotice findings={findings} />
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('batchNew.name')} placeholder={t('quick.namePlaceholder')} value={batchName} onChangeText={setName} />
            </View>

            <View style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <AmountField label={t('quick.raw')} density={food.density} unit={unit} onUnit={setUnit} value={rawGrams} onChangeText={setRawGrams} placeholder="600" />
                </View>
                <AppText variant="caption" secondary>
                    {params.packGrams ? t('quick.rawFromPack') : bought ? t('quick.rawFromReceipt') : savedPack ? t('quick.rawSaved') : t('quick.rawHint')}
                </AppText>
            </View>

            {oil ? (
                <View style={{ gap: spacing.xs }}>
                    {checkbox(withOil, t('quick.withOil', { name: oil.name }), () => setWithOil((w) => !w))}
                    {withOil ? (
                        <View style={{ flexDirection: 'row', gap: spacing.m }}>
                            <Field label={t('quick.oil')} suffix="g" numeric value={oilGrams} onChangeText={setOilGrams} placeholder="10" />
                            <View style={{ flex: 1 }} />
                        </View>
                    ) : null}
                </View>
            ) : null}

            <View style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('batchNew.cooked')} suffix="g" numeric value={cookedGrams} onChangeText={setCookedGrams} placeholder="450" />
                </View>
                <AppText variant="caption" secondary>
                    {t('quick.cookedHint')}
                </AppText>
            </View>

            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('quick.portions')}
                </AppText>
                <Chips options={PORTIONS.map((n) => ({ value: n, label: String(n) }))} value={portions} onChange={setPortions} />
            </View>

            {checkbox(saveAsRecipe, t('quick.saveAsRecipe'), () => setSaveAsRecipe((s) => !s))}

            {total ? <NutrientsCard title={t('batch.perPortion')} n={portionByFraction(total, portions)} /> : null}
            {error ? <AppText style={{ color: colors.overText }}>{error}</AppText> : null}
        </Screen>
    );
}
