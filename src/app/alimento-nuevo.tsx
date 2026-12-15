import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { parseDecimal } from '../domain/common/numbers';
import { t } from '../i18n';
import { createFood, getFood } from '../repositories/foods';
import type { FoodState } from '../sources/genericFoods';
import { useBatchDraft } from '../store/batchDraft';
import { spacing, useTheme } from '../theme/theme';

/** A food from its label, per 100 g. `for=batch` adds it to the batch being written instead of logging it. */
export default function NewFood() {
    const params = useLocalSearchParams<{ name?: string; for?: string }>();
    const { colors } = useTheme();
    const addIngredient = useBatchDraft((s) => s.addIngredient);
    const [name, setName] = useState(params.name ?? '');
    const [state, setState] = useState<FoodState>(params.for === 'batch' ? 'raw' : 'ready');
    const [values, setValues] = useState({ kcal: '', protein: '', carbs: '', fat: '', fiber: '' });
    const [error, setError] = useState<string | null>(null);

    const set = (key: keyof typeof values) => (text: string) => setValues((v) => ({ ...v, [key]: text }));

    const save = () => {
        const kcal = parseDecimal(values.kcal);
        const protein = parseDecimal(values.protein);
        const carbs = parseDecimal(values.carbs);
        const fat = parseDecimal(values.fat);
        const fiber = values.fiber.trim() ? parseDecimal(values.fiber) : 0;
        if (!name.trim() || kcal == null || protein == null || carbs == null || fat == null || fiber == null) return setError(t('food.errorRequired'));
        if (protein + carbs + fat > 100) return setError(t('food.errorMacros'));
        const id = createFood(db, { name, state, kcal, protein, carbs, fat, fiber });
        if (params.for === 'batch') {
            const food = getFood(db, id)!;
            addIngredient({ foodId: id, name: food.name, state: food.state, kcal, protein, carbs, fat, fiber });
            router.back();
        } else {
            router.replace({ pathname: '/registrar', params: { foodId: id } });
        }
    };

    return (
        <Screen pushed footer={<Button label={t('food.save')} onPress={save} />}>
            <Header title={t('food.newTitle')} />
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('food.name')} value={name} onChangeText={setName} autoFocus={!name} />
            </View>
            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('food.state')}
                </AppText>
                <Chips<FoodState>
                    options={(['raw', 'cooked', 'ready'] as const).map((s) => ({ value: s, label: t(`state.${s}`) }))}
                    value={state}
                    onChange={setState}
                />
            </View>
            <Card style={{ gap: spacing.m }}>
                <View>
                    <AppText variant="heading">{t('food.per100')}</AppText>
                    <AppText variant="caption" secondary>
                        {t('food.labelHint')}
                    </AppText>
                </View>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('food.kcal')} suffix="kcal" numeric value={values.kcal} onChangeText={set('kcal')} />
                    <Field label={t('food.protein')} suffix="g" numeric value={values.protein} onChangeText={set('protein')} />
                </View>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('food.carbs')} suffix="g" numeric value={values.carbs} onChangeText={set('carbs')} />
                    <Field label={t('food.fat')} suffix="g" numeric value={values.fat} onChangeText={set('fat')} />
                </View>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('food.fiber')} suffix="g" numeric value={values.fiber} onChangeText={set('fiber')} />
                    <View style={{ flex: 1 }} />
                </View>
            </Card>
            {error ? <AppText style={{ color: colors.overText }}>{error}</AppText> : null}
        </Screen>
    );
}
