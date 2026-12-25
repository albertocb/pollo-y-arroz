import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AllergenNotice } from '../components/AllergenNotice';
import { AmountField } from '../components/AmountField';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { confirmAllergens } from '../components/confirmAllergens';
import { dayName } from '../components/dayName';
import { Field } from '../components/Field';
import { foodDetail } from '../components/FoodList';
import { Header } from '../components/Header';
import { NutrientsCard } from '../components/NutrientsCard';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { isValidDate, localDate } from '../domain/common/dates';
import { formatNumber, parseDecimal } from '../domain/common/numbers';
import { portionByWeight, scale, type Nutrients } from '../domain/nutrition/batch';
import { defaultUnit, per100gFromMl, toGrams, type AmountUnit } from '../domain/nutrition/liquid';
import { mealForHour, MEALS, type Meal } from '../domain/nutrition/meals';
import { t } from '../i18n';
import { batchFoodIds, checkFoods } from '../repositories/allergens';
import { getBatch } from '../repositories/batches';
import { getFood, setFoodFiber } from '../repositories/foods';
import { logBatchPortion, logFood } from '../repositories/log';
import { spacing } from '../theme/theme';

/** Log grams of a food, or a portion of a batch (weighed, or as containers). */
export default function LogScreen() {
    const params = useLocalSearchParams<{ foodId?: string; batchId?: string; date?: string; meal?: string }>();
    // Set when adding to an earlier day from its meal; otherwise it is logged today.
    const past = params.date && isValidDate(params.date) && params.date < localDate() ? params.date : null;
    const food = useDbQuery((d) => (params.foodId ? getFood(d, Number(params.foodId)) : undefined));
    const batch = useDbQuery((d) => (params.batchId ? getBatch(d, Number(params.batchId)) : undefined));
    const findings = useDbQuery((d) => (food ? checkFoods(d, [food.id]) : batch ? checkFoods(d, batchFoodIds(d, batch.id)) : []));
    const [meal, setMeal] = useState<Meal>(() => (MEALS.includes(params.meal as Meal) ? (params.meal as Meal) : mealForHour(new Date().getHours())));
    const [mode, setMode] = useState<'weight' | 'portions'>(batch?.portions ? 'portions' : 'weight');
    const [grams, setGrams] = useState('');
    const [unit, setUnit] = useState<AmountUnit>(() => defaultUnit(food?.density));
    const [portions, setPortions] = useState(1);
    const [fiber, setFiber] = useState('');

    if (!food && !batch) return <Screen pushed><Header title={t('log.title')} /></Screen>;

    const amount = parseDecimal(grams);
    let gramsEaten: number | null = amount == null ? null : toGrams(amount, unit, food?.density);
    if (batch && mode === 'portions' && batch.portions) gramsEaten = (batch.cookedGrams * portions) / batch.portions;
    // A food without fibre data can get it here, from its label, before it is logged.
    const askFiber = !!food && !food.fiberKnown;
    const fiberLabel = askFiber && fiber.trim() ? parseDecimal(fiber) : null;
    const fiberInvalid = askFiber && !!fiber.trim() && fiberLabel == null;
    // Typed as the label gives it, per 100 ml for a drink; kept per 100 g like the rest.
    const fiberTyped = fiberLabel != null && food?.density ? per100gFromMl(fiberLabel, food.density) : fiberLabel;
    let preview: Nutrients | null = null;
    if (gramsEaten && gramsEaten > 0) preview = food ? scale(fiberTyped != null ? { ...food, fiber: fiberTyped, fiberKnown: true } : food, gramsEaten) : portionByWeight(batch!, batch!.cookedGrams, gramsEaten);

    const save = () => {
        if (!gramsEaten || !(gramsEaten > 0) || fiberInvalid) return;
        confirmAllergens(findings, food?.name ?? batch!.name, () => store(gramsEaten));
    };
    const store = (eaten: number) => {
        const date = past ?? localDate();
        if (food && fiberTyped != null) setFoodFiber(db, food.id, fiberTyped);
        if (food) logFood(db, { date, meal, foodId: food.id, grams: eaten });
        else logBatchPortion(db, { date, meal, batchId: batch!.id, grams: eaten });
        // Back to the meal being reviewed, which is under the list and this screen.
        if (past) router.dismiss(2);
        else router.dismissTo('/');
    };

    let hint = t('log.weighBatch');
    if (food?.state === 'raw') hint = t('log.weighRaw');
    else if (food?.state === 'cooked') hint = t('log.weighCooked');
    else if (food) hint = '';

    return (
        <Screen pushed footer={<Button label={t('log.save')} disabled={!preview || fiberInvalid} onPress={save} />}>
            <Header title={food?.name ?? batch!.name} />
            {past ? <AppText variant="label">{t('log.onDay', { date: dayName(past) })}</AppText> : null}
            {food ? <AppText secondary>{foodDetail(food)}</AppText> : null}
            {batch ? <AppText secondary>{t('log.leftInBatch', { grams: formatNumber(batch.leftGrams) })}</AppText> : null}
            <AllergenNotice findings={findings} foodId={food?.id} />
            {hint ? <AppText variant="caption" secondary>{hint}</AppText> : null}

            {batch?.portions ? (
                <Chips
                    options={[
                        { value: 'portions', label: t('log.byPortion') },
                        { value: 'weight', label: t('log.byWeight') },
                    ]}
                    value={mode}
                    onChange={setMode}
                />
            ) : null}

            {batch?.portions && mode === 'portions' ? (
                <View style={{ gap: spacing.xs }}>
                    <AppText variant="label" secondary>
                        {t('log.portionsOf', { n: batch.portions })}
                    </AppText>
                    <Chips options={[0.5, 1, 1.5, 2].map((n) => ({ value: n, label: formatNumber(n, n % 1 ? 1 : 0) }))} value={portions} onChange={setPortions} />
                </View>
            ) : (
                <View style={{ flexDirection: 'row' }}>
                    <AmountField label={t('log.grams')} density={food?.density} unit={unit} onUnit={setUnit} autoFocus value={grams} onChangeText={setGrams} placeholder="150" />
                </View>
            )}

            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('log.meal')}
                </AppText>
                <Chips options={MEALS.map((m) => ({ value: m, label: t(`meal.${m}`) }))} value={meal} onChange={setMeal} />
            </View>

            {askFiber ? (
                <View style={{ gap: spacing.xs }}>
                    <View style={{ flexDirection: 'row', gap: spacing.m }}>
                        <Field label={t(food?.density ? 'log.fiberMl' : 'log.fiber')} suffix="g" numeric value={fiber} onChangeText={setFiber} placeholder={t('food.fiberNoData')} error={fiberInvalid ? t('food.errorFiber') : null} />
                        <View style={{ flex: 1 }} />
                    </View>
                    <AppText variant="caption" secondary>
                        {t('log.fiberHint')}
                    </AppText>
                </View>
            ) : null}

            {preview ? <NutrientsCard title={t('log.adds')} n={preview} /> : null}
        </Screen>
    );
}
