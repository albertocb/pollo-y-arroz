import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AllergenNotice } from '../components/AllergenNotice';
import { AmountField } from '../components/AmountField';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { confirmAllergens } from '../components/confirmAllergens';
import { dayName } from '../components/dayName';
import { Header } from '../components/Header';
import { Divider, ListRow } from '../components/ListRow';
import { NutrientsCard } from '../components/NutrientsCard';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { isValidDate, localDate } from '../domain/common/dates';
import { formatNumber, parseDecimal } from '../domain/common/numbers';
import { add, ZERO, type Nutrients } from '../domain/nutrition/batch';
import { amountLabel, amountText, defaultUnit, toGrams, type AmountUnit } from '../domain/nutrition/liquid';
import { MEALS, type Meal } from '../domain/nutrition/meals';
import { dayKind } from '../domain/patterns/patterns';
import { t } from '../i18n';
import { checkFoods, foodIdsOf } from '../repositories/allergens';
import { entriesForDate } from '../repositories/log';
import { confirmMeal, getPattern, setSkipped, suggestMeal, type DraftLine } from '../repositories/patterns';
import { currentTargets } from '../repositories/targets';
import { showDialog } from '../store/dialog';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';

type Line = DraftLine & { typed: string; unit: AmountUnit; removed: boolean };

const usual = (l: DraftLine, unit: AmountUnit) => (l.density ? amountText(l.grams, unit, l.density) : formatNumber(l.grams, l.grams % 1 ? 1 : 0).replace('.', ''));

const times = (n: Nutrients, k: number): Nutrients => ({ kcal: n.kcal * k, protein: n.protein * k, carbs: n.carbs * k, fat: n.fat * k, fiber: n.fiber * k, fiberPartial: n.fiberPartial });

/**
 * Goes through one meal of the pattern before it is logged. The usual amounts
 * are filled in, but nothing reaches the log until the user confirms: the
 * pattern saves typing, never stands in for what was eaten.
 */
export default function ConfirmMeal() {
    const params = useLocalSearchParams<{ date?: string; meal?: string }>();
    const date = params.date && isValidDate(params.date) ? params.date : localDate();
    const meal: Meal = MEALS.includes(params.meal as Meal) ? (params.meal as Meal) : 'breakfast';
    const { colors } = useTheme();
    const [lines, setLines] = useState<Line[]>(() => suggestMeal(db, date, meal).map((l) => ({ ...l, unit: defaultUnit(l.density), typed: usual(l, defaultUnit(l.density)), removed: l.alreadyTaken })));
    const slot = getPattern(db, dayKind(date)).find((s) => s.meal === meal);
    const title = slot?.label || t(`meal.${meal}`);

    const update = (key: string, change: Partial<Line>) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...change } : l)));

    const chosen = lines.filter((l) => !l.removed && l.source && l.perGram);
    const amounts = chosen.map((l) => {
        const amount = parseDecimal(l.typed);
        return amount == null ? null : toGrams(amount, l.unit, l.density);
    });
    const valid = chosen.length > 0 && amounts.every((g) => g != null && g > 0);
    const total = chosen.reduce((sum, l, i) => (amounts[i] && amounts[i]! > 0 ? add(sum, times(l.perGram!, amounts[i]!)) : sum), ZERO);
    const findings = useDbQuery((d) => (chosen.length ? checkFoods(d, foodIdsOf(d, chosen.map((l) => l.source!))) : []));

    // What this meal already has that day, so something just added is seen here.
    const logged = useDbQuery((d) => entriesForDate(d, date)).filter((e) => e.meal === meal);

    // Only a hint: the usual amounts are never changed for the user.
    const split = useDbQuery((d) => (date === localDate() ? currentTargets(d, date)?.split : null));
    const extraCarbs = split ? Math.round((split.today.kcal - split.average) / 4 / 5) * 5 : 0;

    const save = () => {
        if (!valid) return;
        confirmAllergens(findings, title, store);
    };
    const store = () => {
        confirmMeal(
            db,
            date,
            meal,
            chosen.map((l, i) => ({ source: l.source!, grams: amounts[i]! })),
        );
        router.back();
    };

    const skip = () => {
        const name = title.toLowerCase();
        showDialog(date === localDate() ? t('today.pattern.skipTitle', { meal: name }) : t('confirm.skipTitlePast', { meal: name, date: dayName(date) }), t('today.pattern.skipBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('confirm.skip'),
                onPress: () => {
                    setSkipped(db, date, meal, true);
                    router.back();
                },
            },
        ]);
    };
    const addOther = () => (date < localDate() ? router.push({ pathname: '/apuntar', params: { date, meal } }) : router.navigate('/anadir'));

    return (
        <Screen pushed footer={<Button label={chosen.length > 1 ? t('confirm.saveN', { n: chosen.length }) : t('confirm.save')} disabled={!valid} onPress={save} />}>
            <Header title={t('confirm.title', { meal: title, date: dayName(date) })} />
            {logged.length > 0 ? (
                <Card style={{ paddingVertical: 4 }}>
                    <AppText variant="heading" style={{ paddingTop: spacing.s }}>
                        {t('confirm.logged')}
                    </AppText>
                    {logged.map((e, i) => (
                        <View key={e.id}>
                            {i > 0 ? <Divider /> : null}
                            <ListRow title={e.name} detail={`${amountLabel(e.grams, e.density)} · ${formatNumber(e.protein)} g ${t('today.protein').toLowerCase()}`} />
                        </View>
                    ))}
                </Card>
            ) : null}
            {lines.length === 0 ? (
                <AppText secondary>{t('confirm.empty')}</AppText>
            ) : (
                <>
                    <AppText variant="caption" secondary>
                        {t('confirm.hint')}
                    </AppText>
                    {split && extraCarbs !== 0 ? (
                        <AppText variant="caption">
                            {t(split.today.training ? 'confirm.trainingDay' : 'confirm.restDay', { carbs: Math.abs(extraCarbs), way: t(extraCarbs > 0 ? 'confirm.more' : 'confirm.less') })}
                        </AppText>
                    ) : null}
                    <Card style={{ gap: spacing.m }}>
                        {lines.map((l) => {
                            const usable = !!(l.source && l.perGram);
                            const off = l.removed || !usable;
                            return (
                                <View key={l.key} style={{ gap: spacing.xs }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s, opacity: off ? 0.5 : 1 }}>
                                        <AmountField
                                            label={l.name}
                                            density={l.density}
                                            unit={l.unit}
                                            // The usual amount stays the same in the other unit; a number typed is kept as typed.
                                            onUnit={(unit) => update(l.key, l.typed === usual(l, l.unit) ? { unit, typed: usual(l, unit) } : { unit })}
                                            editable={!off} value={l.typed} onChangeText={(typed) => update(l.key, { typed })}
                                            selectTextOnFocus
                                        />
                                        {usable ? (
                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel={t(l.removed ? 'confirm.restore' : 'confirm.remove', { name: l.name })}
                                                onPress={() => update(l.key, { removed: !l.removed })}
                                                style={{ width: TOUCH_TARGET, height: TOUCH_TARGET + 4, alignItems: 'center', justifyContent: 'center' }}
                                            >
                                                <Ionicons name={l.removed ? 'arrow-undo' : 'close'} size={22} color={colors.textSecondary} />
                                            </Pressable>
                                        ) : null}
                                    </View>
                                    {usable && l.alreadyTaken ? (
                                        <AppText variant="caption" secondary>
                                            {t('confirm.alreadyTaken')}
                                        </AppText>
                                    ) : null}
                                    {!usable ? (
                                        <AppText variant="caption" style={{ color: colors.overText }}>
                                            {t('confirm.unavailable')}
                                        </AppText>
                                    ) : null}
                                </View>
                            );
                        })}
                    </Card>
                    <AllergenNotice findings={findings} />
                </>
            )}
            <Button label={t('confirm.skip')} kind="quiet" onPress={skip} />
            {date <= localDate() ? <Button label={t('confirm.addOther')} kind="quiet" onPress={addOther} /> : null}
            {chosen.length > 0 ? <NutrientsCard title={t('confirm.adds')} n={total} /> : null}
        </Screen>
    );
}
