import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { foodDetail } from '../components/FoodList';
import { Header } from '../components/Header';
import { NutrientsCard } from '../components/NutrientsCard';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { localDate } from '../domain/common/dates';
import { formatNumber, parseDecimal } from '../domain/common/numbers';
import { portionByWeight, scale, type Nutrients } from '../domain/nutrition/batch';
import { mealForHour, MEALS, type Meal } from '../domain/nutrition/meals';
import { t } from '../i18n';
import { getBatch } from '../repositories/batches';
import { getFood } from '../repositories/foods';
import { logBatchPortion, logFood } from '../repositories/log';
import { spacing } from '../theme/theme';

/** Log grams of a food, or a portion of a batch (weighed, or as containers). */
export default function LogScreen() {
    const params = useLocalSearchParams<{ foodId?: string; batchId?: string }>();
    const food = useDbQuery((d) => (params.foodId ? getFood(d, Number(params.foodId)) : undefined));
    const batch = useDbQuery((d) => (params.batchId ? getBatch(d, Number(params.batchId)) : undefined));
    const [meal, setMeal] = useState<Meal>(() => mealForHour(new Date().getHours()));
    const [mode, setMode] = useState<'weight' | 'portions'>(batch?.portions ? 'portions' : 'weight');
    const [grams, setGrams] = useState('');
    const [portions, setPortions] = useState(1);

    if (!food && !batch) return <Screen pushed><Header title={t('log.title')} /></Screen>;

    let gramsEaten: number | null = parseDecimal(grams);
    if (batch && mode === 'portions' && batch.portions) gramsEaten = (batch.cookedGrams * portions) / batch.portions;
    let preview: Nutrients | null = null;
    if (gramsEaten && gramsEaten > 0) preview = food ? scale(food, gramsEaten) : portionByWeight(batch!, batch!.cookedGrams, gramsEaten);

    const save = () => {
        if (!gramsEaten || !(gramsEaten > 0)) return;
        const date = localDate();
        if (food) logFood(db, { date, meal, foodId: food.id, grams: gramsEaten });
        else logBatchPortion(db, { date, meal, batchId: batch!.id, grams: gramsEaten });
        router.dismissTo('/');
    };

    let hint = t('log.weighBatch');
    if (food?.state === 'raw') hint = t('log.weighRaw');
    else if (food?.state === 'cooked') hint = t('log.weighCooked');
    else if (food) hint = '';

    return (
        <Screen pushed footer={<Button label={t('log.save')} disabled={!preview} onPress={save} />}>
            <Header title={food?.name ?? batch!.name} />
            {food ? <AppText secondary>{foodDetail(food)}</AppText> : null}
            {batch ? <AppText secondary>{t('log.leftInBatch', { grams: formatNumber(batch.leftGrams) })}</AppText> : null}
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
                        {t('log.portions')} ({t('log.portionsOf', { n: batch.portions })})
                    </AppText>
                    <Chips options={[0.5, 1, 1.5, 2].map((n) => ({ value: n, label: formatNumber(n, n % 1 ? 1 : 0) }))} value={portions} onChange={setPortions} />
                </View>
            ) : (
                <View style={{ flexDirection: 'row' }}>
                    <Field label={t('log.grams')} suffix="g" numeric autoFocus value={grams} onChangeText={setGrams} placeholder="150" />
                </View>
            )}

            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('log.meal')}
                </AppText>
                <Chips options={MEALS.map((m) => ({ value: m, label: t(`meal.${m}`) }))} value={meal} onChange={setMeal} />
            </View>

            {preview ? <NutrientsCard title={t('log.adds')} n={preview} /> : null}
        </Screen>
    );
}
