import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AllergenNotice } from '../components/AllergenNotice';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chips } from '../components/Chips';
import { confirmAllergens } from '../components/confirmAllergens';
import { Field } from '../components/Field';
import { foodDetail, FoodList } from '../components/FoodList';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { INTAKE_KINDS } from '../db/schema';
import { useDbQuery } from '../db/useDbQuery';
import { parseDecimal } from '../domain/common/numbers';
import { COFFEE, CREATINE_DOSE_G, iuToUg, NO_AMOUNTS, ugToIu, VITAMIN_D_MAX_UG, type Amounts } from '../domain/intake/intake';
import { t } from '../i18n';
import { checkFoods } from '../repositories/allergens';
import { getFood, searchFoods } from '../repositories/foods';
import { archiveIntakeItem, getIntakeItem, itemWithFood, saveIntakeItem, type IntakeItem, type IntakeKind } from '../repositories/intakes';
import { showDialog } from '../store/dialog';
import { useSupplementFood } from '../store/supplementFood';
import { spacing, useTheme } from '../theme/theme';

/** The amounts each kind asks for; the first is needed. */
const FIELDS: Record<IntakeKind, (keyof Amounts)[]> = {
    caffeine: ['caffeineMg', 'waterMl'],
    creatine: ['creatineG'],
    protein: [],
    collagen: ['collagenG', 'vitaminCMg'],
    vitamin_d: ['vitaminDUg'],
    vitamin_c: ['vitaminCMg'],
    other: [],
};
const UNITS: Record<keyof Amounts, string> = { waterMl: 'ml', caffeineMg: 'mg', creatineG: 'g', collagenG: 'g', vitaminCMg: 'mg', vitaminDUg: 'µg' };
const DEFAULTS: Partial<Record<IntakeKind, Partial<Amounts>>> = { caffeine: COFFEE, creatine: { creatineG: CREATINE_DOSE_G } };

const show = (n: number | null | undefined) => (n == null ? '' : String(Math.round(n * 1000) / 1000).replace('.', ','));

/** Sets up a drink or supplement: what a dose gives and how many a day. */
export default function Supplement() {
    const params = useLocalSearchParams<{ id?: string; kind?: string }>();
    const { colors } = useTheme();
    const [saved] = useState(() => (params.id ? getIntakeItem(db, Number(params.id)) : undefined));
    const kind: IntakeKind = saved?.kind ?? (INTAKE_KINDS.includes(params.kind as IntakeKind) ? (params.kind as IntakeKind) : 'other');
    const fields = FIELDS[kind];
    const takesFood = kind === 'protein' || kind === 'collagen';

    const [name, setName] = useState(saved?.name ?? (kind === 'other' ? '' : t(`intakeKind.${kind}`)));
    const [amounts, setAmounts] = useState(() => {
        const from: Partial<Amounts> = saved ?? DEFAULTS[kind] ?? {};
        return Object.fromEntries(fields.map((k) => [k, show(from[k])])) as Partial<Record<keyof Amounts, string>>;
    });
    const [unit, setUnit] = useState<'ug' | 'iu'>('ug');
    const [doses, setDoses] = useState(saved?.dosesPerDay ?? 1);
    const [foodId, setFoodId] = useState<number | null>(saved?.foodId ?? null);
    const [grams, setGrams] = useState(show(saved?.foodGrams));
    const [query, setQuery] = useState('');
    const [error, setError] = useState<string | null>(null);

    // A food created from here comes back through this store.
    const created = useSupplementFood((s) => s.foodId);
    const clearCreated = useSupplementFood((s) => s.clear);
    useEffect(() => clearCreated, [clearCreated]);
    const chosenId = created ?? foodId;
    const food = useDbQuery((d) => (chosenId != null ? getFood(d, chosenId) : undefined));
    // Without a food behind it, nothing is known of what it has: every allergen is unconfirmed.
    const findings = useDbQuery((d) => checkFoods(d, food ? [food.id] : []));
    const results = useDbQuery((d) => (takesFood && !food && query.trim().length >= 2 ? searchFoods(d, query, 8) : []));

    /** Same dose, written in the other unit. */
    const changeUnit = (next: 'ug' | 'iu') => {
        if (next === unit) return;
        const n = parseDecimal(amounts.vitaminDUg ?? '');
        if (n != null) setAmounts((a) => ({ ...a, vitaminDUg: show(next === 'iu' ? ugToIu(n) : iuToUg(n)) }));
        setUnit(next);
    };

    const save = () => {
        const values: Amounts = { ...NO_AMOUNTS };
        for (const [i, key] of fields.entries()) {
            const text = amounts[key]?.trim() ?? '';
            const n = text ? parseDecimal(text) : null;
            if ((text || i === 0) && !(n != null && n > 0)) return setError(t('supplement.errorAmount'));
            values[key] = key === 'vitaminDUg' && unit === 'iu' && n != null ? iuToUg(n) : n;
        }
        if (!name.trim()) return setError(t('supplement.errorName'));
        const foodGrams = food ? parseDecimal(grams) : null;
        if (kind === 'protein' && !food) return setError(t('supplement.errorFood'));
        if (food && !(foodGrams != null && foodGrams > 0)) return setError(t('supplement.errorGrams'));
        const taken = food && itemWithFood(db, food.id, saved?.id);
        if (taken) return setError(t('supplement.errorFoodTaken', { name: taken.name }));
        const store = () => {
            saveIntakeItem(db, { name, kind, dosesPerDay: doses, ...values, foodId: food?.id ?? null, foodGrams }, saved?.id);
            router.back();
        };
        // Weight rises with water in the muscle at first: said once, when it is added.
        const go = () => confirmAllergens(findings, name.trim(), store);
        if (kind === 'creatine' && !saved) return showDialog(t('supplement.creatineTitle'), t('supplement.creatineBody'), [{ text: t('supplement.understood'), onPress: go }]);
        go();
    };

    // Takes the item instead of reading `saved!`: the React Compiler would read it on every render, also when there is none.
    const remove = (item: IntakeItem) =>
        showDialog(t('supplement.removeTitle', { name: item.name }), t('supplement.removeBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('supplement.remove'),
                style: 'destructive',
                onPress: () => {
                    archiveIntakeItem(db, item.id);
                    router.back();
                },
            },
        ]);

    const vitaminD = parseDecimal(amounts.vitaminDUg ?? '');
    const vitaminDHigh = vitaminD != null && (unit === 'iu' ? iuToUg(vitaminD) : vitaminD) * doses > VITAMIN_D_MAX_UG;

    return (
        <Screen pushed footer={<Button label={t('supplement.save')} onPress={save} />}>
            <Header title={saved ? saved.name : t(`intakeKind.${kind}`)} />
            {kind === 'collagen' ? (
                <Card style={{ gap: spacing.xs, backgroundColor: colors.accentSoft, borderWidth: 0 }}>
                    <AppText variant="heading" style={{ color: colors.accentText }}>
                        {t('supplement.collagenTitle')}
                    </AppText>
                    <AppText>{t('supplement.collagenBody')}</AppText>
                    <AppText variant="caption">{t('supplement.collagenProtein')}</AppText>
                </Card>
            ) : null}
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('food.name')} value={name} onChangeText={setName} autoFocus={kind === 'other' && !saved} />
            </View>
            {fields.length > 0 ? (
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    {fields.map((key, i) => (
                        <Field
                            key={key}
                            label={t(`supplement.${key}`) + (i > 0 ? ` ${t('supplement.optional')}` : '')}
                            suffix={key === 'vitaminDUg' && unit === 'iu' ? t('supplement.iu') : UNITS[key]}
                            numeric
                            value={amounts[key] ?? ''}
                            onChangeText={(v) => setAmounts((a) => ({ ...a, [key]: v }))}
                        />
                    ))}
                </View>
            ) : null}
            {kind === 'vitamin_d' ? (
                <Chips<'ug' | 'iu'>
                    options={[
                        { value: 'ug', label: 'µg' },
                        { value: 'iu', label: t('supplement.iu') },
                    ]}
                    value={unit}
                    onChange={changeUnit}
                />
            ) : null}
            {vitaminDHigh ? (
                <AppText variant="caption" style={{ color: colors.overText }}>
                    {t('intake.vitaminDHigh')}
                </AppText>
            ) : null}
            {kind === 'caffeine' || kind === 'creatine' || kind === 'vitamin_c' || kind === 'vitamin_d' ? (
                <AppText variant="caption" secondary>
                    {t(`supplement.hint.${kind}`)}
                </AppText>
            ) : null}

            {takesFood ? (
                <View style={{ gap: spacing.s }}>
                    <AppText variant="heading">{t('supplement.food')}</AppText>
                    <AppText variant="caption" secondary>
                        {t(kind === 'protein' ? 'supplement.foodHint' : 'supplement.foodHintCollagen')}
                    </AppText>
                    {food ? (
                        <Card style={{ gap: spacing.m }}>
                            <View>
                                <AppText variant="heading">{food.name}</AppText>
                                <AppText variant="caption" secondary>
                                    {foodDetail(food)}
                                </AppText>
                            </View>
                            <View style={{ flexDirection: 'row' }}>
                                <Field label={t('supplement.grams')} suffix="g" numeric value={grams} onChangeText={setGrams} placeholder="30" />
                            </View>
                            <Button
                                label={t('supplement.changeFood')}
                                kind="quiet"
                                onPress={() => {
                                    clearCreated();
                                    setFoodId(null);
                                }}
                            />
                        </Card>
                    ) : (
                        <>
                            <View style={{ flexDirection: 'row' }}>
                                <Field label={t('add.search')} value={query} onChangeText={setQuery} autoCorrect={false} />
                            </View>
                            <FoodList foods={results} onPick={(f) => {
                                    setFoodId(f.id);
                                    setError(null);
                                }} />
                            <Button
                                label={t('add.newFood')}
                                kind="quiet"
                                onPress={() => {
                                    setError(null);
                                    router.push({ pathname: '/alimento-nuevo', params: { name: query.trim() || name, for: 'supplement' } });
                                }}
                            />
                        </>
                    )}
                </View>
            ) : null}

            <AllergenNotice findings={findings} foodId={food?.id} />
            {kind !== 'caffeine' ? (
                <View style={{ gap: spacing.xs }}>
                    <AppText variant="label" secondary>
                        {t('supplement.perDay')}
                    </AppText>
                    <Chips options={[1, 2, 3, 4].map((n) => ({ value: n, label: String(n) }))} value={doses} onChange={setDoses} />
                </View>
            ) : null}
            {error ? <AppText style={{ color: colors.overText }}>{error}</AppText> : null}
            {saved ? <Button label={t('supplement.remove')} kind="danger" onPress={() => remove(saved)} /> : null}
        </Screen>
    );
}
