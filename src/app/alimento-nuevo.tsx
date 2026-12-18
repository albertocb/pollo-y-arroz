import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { formatNumber, parseDecimal } from '../domain/common/numbers';
import { t } from '../i18n';
import { createFood, getFood } from '../repositories/foods';
import type { FoodState } from '../sources/genericFoods';
import { isComplete, lookupBarcode, OFF_SOURCE, type Lookup } from '../sources/openFoodFacts';
import { addToDraft, type FoodTarget } from '../store/batchDraft';
import { spacing, useTheme } from '../theme/theme';

type Values = { kcal: string; protein: string; carbs: string; fat: string; fiber: string };
const EMPTY: Values = { kcal: '', protein: '', carbs: '', fat: '', fiber: '' };
const show = (n: number | null) => (n == null ? '' : formatNumber(n, n % 1 ? 1 : 0).replace('.', ''));

/**
 * A food per 100 g, typed from its label or filled from Open Food Facts when
 * it comes from a scanned barcode. `for` says where it goes next: logging it,
 * or the batch or recipe being written.
 */
export default function NewFood() {
    const params = useLocalSearchParams<{ name?: string; for?: FoodTarget; barcode?: string }>();
    const target: FoodTarget = params.for ?? 'log';
    const barcode = params.barcode ?? null;
    const { colors } = useTheme();
    const [name, setName] = useState(params.name ?? '');
    const [brand, setBrand] = useState('');
    const [state, setState] = useState<FoodState>(target === 'log' ? 'ready' : 'raw');
    const [values, setValues] = useState<Values>(EMPTY);
    const [lookup, setLookup] = useState<Lookup | 'loading' | null>(barcode ? 'loading' : null);
    const [edited, setEdited] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!barcode) return;
        let live = true;
        lookupBarcode(barcode).then((result) => {
            if (!live) return;
            setLookup(result);
            if (result.kind !== 'found') return;
            const p = result.product;
            setName(p.name);
            setBrand(p.brand ?? '');
            setValues({ kcal: show(p.kcal), protein: show(p.protein), carbs: show(p.carbs), fat: show(p.fat), fiber: show(p.fiber) });
        });
        return () => {
            live = false;
        };
    }, [barcode]);

    const set = (key: keyof Values) => (text: string) => {
        setEdited(true);
        setValues((v) => ({ ...v, [key]: text }));
    };
    const fromOff = lookup !== 'loading' && lookup?.kind === 'found';

    const save = () => {
        const kcal = parseDecimal(values.kcal);
        const protein = parseDecimal(values.protein);
        const carbs = parseDecimal(values.carbs);
        const fat = parseDecimal(values.fat);
        // Empty fibre is "no data", not 0: the day's fibre then shows as a lower bound.
        const fiberText = values.fiber.trim();
        const fiber = fiberText ? parseDecimal(fiberText) : null;
        if (!name.trim() || kcal == null || protein == null || carbs == null || fat == null) return setError(t('food.errorRequired'));
        if (fiberText && fiber == null) return setError(t('food.errorFiber'));
        if (protein + carbs + fat > 100) return setError(t('food.errorMacros'));
        // Values the user corrected are theirs, not Open Food Facts'.
        const source = fromOff && !edited ? OFF_SOURCE : undefined;
        const id = createFood(db, { name, brand, state, kcal, protein, carbs, fat, fiber, barcode, source });
        if (target === 'log') return router.replace({ pathname: '/registrar', params: { foodId: id } });
        const food = getFood(db, id)!;
        addToDraft(target, { foodId: id, name: food.name, state: food.state, kcal, protein, carbs, fat, fiber: food.fiber });
        router.back();
    };

    let notice: string | null = null;
    if (lookup && lookup !== 'loading') {
        if (lookup.kind === 'found') notice = isComplete(lookup.product) ? t('scan.found') : t('scan.incomplete');
        else if (lookup.kind === 'not_found') notice = t('scan.notFound');
        else notice = t('scan.offline');
    }

    return (
        <Screen pushed footer={<Button label={t('food.save')} disabled={lookup === 'loading'} onPress={save} />}>
            <Header title={barcode ? t('scan.productTitle') : t('food.newTitle')} />
            {barcode ? (
                <Card style={{ gap: spacing.xs, backgroundColor: fromOff ? colors.onTargetSoft : colors.accentSoft, borderWidth: 0 }}>
                    <AppText variant="label" secondary>
                        {t('scan.code', { code: barcode })}
                    </AppText>
                    {lookup === 'loading' ? (
                        <View style={{ flexDirection: 'row', gap: spacing.s, alignItems: 'center' }}>
                            <ActivityIndicator color={colors.primary} />
                            <AppText>{t('scan.looking')}</AppText>
                        </View>
                    ) : (
                        <AppText>{notice}</AppText>
                    )}
                </Card>
            ) : null}
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('food.name')} value={name} onChangeText={setName} autoFocus={!name && !barcode} />
            </View>
            {barcode ? (
                <View style={{ flexDirection: 'row' }}>
                    <Field label={t('food.brand')} value={brand} onChangeText={setBrand} />
                </View>
            ) : null}
            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('food.state')}
                </AppText>
                <Chips<FoodState>
                    options={(['raw', 'cooked', 'ready'] as const).map((s) => ({ value: s, label: t(`state.${s}`) }))}
                    value={state}
                    onChange={setState}
                />
                {barcode ? (
                    <AppText variant="caption" secondary>
                        {t('scan.stateHint')}
                    </AppText>
                ) : null}
            </View>
            <Card style={{ gap: spacing.m }}>
                <View>
                    <AppText variant="heading">{t('food.per100')}</AppText>
                    <AppText variant="caption" secondary>
                        {fromOff ? t('scan.checkLabel') : t('food.labelHint')}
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
                    <Field label={t('food.fiber')} suffix="g" numeric value={values.fiber} onChangeText={set('fiber')} placeholder={t('food.fiberNoData')} />
                    <View style={{ flex: 1 }} />
                </View>
                <AppText variant="caption" secondary>
                    {t('food.fiberHint')}
                </AppText>
                {fromOff ? (
                    <AppText variant="caption" secondary>
                        {t('scan.attribution')}
                    </AppText>
                ) : null}
            </Card>
            {error ? <AppText style={{ color: colors.overText }}>{error}</AppText> : null}
        </Screen>
    );
}
