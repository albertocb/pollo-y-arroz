import { router } from 'expo-router';
import { View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { confirmIncompleteDay } from '../../components/confirmIncompleteDay';
import { DayTypeCard } from '../../components/DayTypeCard';
import { IntakeToday } from '../../components/IntakeToday';
import { Divider, ListRow } from '../../components/ListRow';
import { MacroBar } from '../../components/MacroBar';
import { ProgressRing } from '../../components/ProgressRing';
import { Screen } from '../../components/Screen';
import { UpdateCard } from '../../components/UpdateCard';
import { WeekCard } from '../../components/WeekCard';
import { db } from '../../db/client';
import { useDbQuery } from '../../db/useDbQuery';
import { addDays } from '../../domain/common/dates';
import { formatNumber } from '../../domain/common/numbers';
import { amountLabel } from '../../domain/nutrition/liquid';
import { MEALS } from '../../domain/nutrition/meals';
import { dayKind } from '../../domain/patterns/patterns';
import { useAllergySetup } from '../../hooks/useAllergySetup';
import { useToday } from '../../hooks/useToday';
import { t } from '../../i18n';
import { isDayIncomplete } from '../../repositories/incompleteDays';
import { isFromIntake } from '../../repositories/intakes';
import { deleteEntry, entriesForDate, totalOf, type LogEntry } from '../../repositories/log';
import { doneSlots, getPattern, inPattern, saveDayAsPattern, setSkipped, unclosedMeals, weekStates, type PatternSlot } from '../../repositories/patterns';
import { currentTargets } from '../../repositories/targets';
import { showDialog } from '../../store/dialog';
import { useAvailableUpdate, useUpdates } from '../../store/updates';
import { spacing, useTheme } from '../../theme/theme';

const kcal10 = (n: number) => formatNumber(Math.round(n / 10) * 10);

export default function Today() {
    const { colors } = useTheme();
    const today = useToday();
    useAllergySetup();
    const current = useDbQuery((d) => currentTargets(d, today));
    const entries = useDbQuery((d) => entriesForDate(d, today));
    const eaten = totalOf(entries);
    const fiberGaps = entries.filter((e) => e.fiberPartial).length;
    const kind = dayKind(today);
    const done = useDbQuery((d) => doneSlots(d, today, today));
    const pending = useDbQuery((d) => getPattern(d, kind)).filter((slot) => inPattern(slot) && !done.has(`${today}|${slot.meal}`));
    const week = useDbQuery((d) => weekStates(d, today));
    const unclosed = useDbQuery((d) => unclosedMeals(d, today));
    const kindName = t(`pattern.kind.${kind}`).toLowerCase();
    const update = useAvailableUpdate();
    const dismissed = useUpdates((s) => s.dismissed);
    const dismissUpdate = useUpdates((s) => s.dismiss);

    const confirmSaveDay = () =>
        showDialog(t('today.pattern.saveDay', { kind: kindName }), t('today.pattern.saveDayBody', { kind: kindName }), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('today.pattern.save'),
                onPress: () => {
                    saveDayAsPattern(db, today);
                    showDialog(t('today.pattern.saveDayDone'), t('today.pattern.saveDayDoneBody', { kind: kindName }));
                },
            },
        ]);
    const incomplete = useDbQuery((d) => isDayIncomplete(d, today));

    const confirmDelete = (entry: LogEntry) =>
        showDialog(t('today.deleteTitle', { name: entry.name }), isFromIntake(db, entry.id) ? t('today.deleteIntake') : undefined, [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('common.delete'), style: 'destructive', onPress: () => deleteEntry(db, entry.id) },
        ]);

    return (
        <Screen>
            <AppText variant="title">{t('tab.today')}</AppText>
            {current ? (
                <>
                    <Hero target={current.targets.kcal} eaten={eaten.kcal} low={current.targets.kcalLow} high={current.targets.kcalHigh} />
                    {current.targets.floored ? (
                        <AppText variant="caption" style={{ color: colors.overText }}>
                            {t('today.floored')}
                        </AppText>
                    ) : null}
                    {current.split ? <DayTypeCard split={current.split} today={today} /> : null}
                    <Card style={{ gap: spacing.s + 2 }}>
                        <MacroBar label={t('today.protein')} eaten={eaten.protein} target={current.targets.protein} color={colors.protein} track={colors.proteinTrack} />
                        <MacroBar label={t('today.carbs')} eaten={eaten.carbs} target={current.targets.carbs} color={colors.carbs} track={colors.carbsTrack} />
                        <MacroBar label={t('today.fat')} eaten={eaten.fat} target={current.targets.fat} color={colors.fat} track={colors.fatTrack} />
                        <MacroBar
                            label={t('today.fiber')}
                            eaten={eaten.fiber}
                            target={current.targets.fiber}
                            color={colors.fiber}
                            track={colors.fiberTrack}
                            atLeast={eaten.fiberPartial}
                        />
                        <AppText variant="caption" secondary>
                            {fiberGaps === 0 ? t('today.fiberHint') : fiberGaps === 1 ? t('today.fiberGapsOne') : t('today.fiberGaps', { n: fiberGaps })}
                        </AppText>
                    </Card>
                </>
            ) : (
                <Card tone="hero" style={{ gap: spacing.s }}>
                    <AppText variant="heading" style={{ color: colors.onFill }}>
                        {t('today.setup.title')}
                    </AppText>
                    <AppText style={{ color: colors.onFill }}>{t('today.setup.body')}</AppText>
                    <Button label={t('today.setup.action')} kind="quiet" onPress={() => router.navigate('/perfil')} style={{ borderColor: colors.onFill, marginTop: spacing.s }} />
                </Card>
            )}

            <IntakeToday today={today} />

            {update && update.version !== dismissed ? <UpdateCard release={update} onDismiss={() => dismissUpdate(update.version)} /> : null}

            {unclosed.length > 0 ? <UnclosedBanner days={unclosed} today={today} /> : null}

            {pending.map((slot) => (
                <PendingSlot key={slot.meal} slot={slot} today={today} />
            ))}

            {entries.length === 0 ? (
                pending.length === 0 ? <AppText secondary>{t('today.empty')}</AppText> : null
            ) : (
                MEALS.map((meal) => {
                    const items = entries.filter((e) => e.meal === meal);
                    if (items.length === 0) return null;
                    return (
                        <Card key={meal}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs }}>
                                <AppText variant="heading">{t(`meal.${meal}`)}</AppText>
                                <AppText variant="label" secondary style={{ fontVariant: ['tabular-nums'] }}>
                                    {kcal10(totalOf(items).kcal)} kcal
                                </AppText>
                            </View>
                            {items.map((e, i) => (
                                <View key={e.id}>
                                    {i > 0 ? <Divider /> : null}
                                    <ListRow
                                        title={e.name}
                                        detail={`${amountLabel(e.grams, e.density)} · ${formatNumber(e.protein)} g ${t('today.protein').toLowerCase()}`}
                                        right={<AppText variant="label" style={{ fontVariant: ['tabular-nums'] }}>{kcal10(e.kcal)}</AppText>}
                                        onLongPress={() => confirmDelete(e)}
                                        accessibilityHint={t('today.deleteHint')}
                                    />
                                </View>
                            ))}
                        </Card>
                    );
                })
            )}
            <Button label={t('today.add')} onPress={() => router.navigate('/anadir')} />
            <WeekCard week={week} today={today} />
            {entries.length > 0 ? <Button label={t('today.pattern.saveDay', { kind: kindName })} kind="quiet" onPress={confirmSaveDay} /> : null}
            {incomplete ? (
                <Card style={{ gap: spacing.s, backgroundColor: colors.accentSoft, borderWidth: 0 }}>
                    <AppText style={{ color: colors.text }}>{t('day.markedToday')}</AppText>
                    <Button label={t('day.unmarkConfirm')} kind="quiet" onPress={() => confirmIncompleteDay(today, null, true)} />
                </Card>
            ) : (
                <Button label={t('day.markIncomplete')} kind="quiet" onPress={() => confirmIncompleteDay(today, null, false)} />
            )}
        </Screen>
    );
}

function Hero({ target, eaten, low, high }: { target: number; eaten: number; low: number; high: number }) {
    const { colors } = useTheme();
    // Rounded so that eaten + left always add up to the target shown.
    const left = target - Math.round(eaten / 10) * 10;
    const over = left < 0;
    return (
        <Card tone="hero" style={{ gap: spacing.m }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                    <AppText variant="label" style={{ color: colors.onFill }}>
                        {t(over ? 'today.over' : 'today.left')}
                    </AppText>
                    <AppText variant="display" style={{ color: colors.onFill }}>
                        {formatNumber(Math.abs(left))}
                    </AppText>
                    <AppText variant="heading" style={{ color: colors.onFill }}>
                        kcal
                    </AppText>
                </View>
                <ProgressRing progress={target > 0 ? eaten / target : 0} color={colors.onFill} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="label" style={{ color: colors.onFill }}>
                    {t('today.eaten')} {kcal10(eaten)}
                </AppText>
                <AppText variant="label" style={{ color: colors.onFill }}>
                    {t('today.target')} {formatNumber(target)}
                </AppText>
            </View>
            <AppText variant="caption" style={{ color: colors.onFill }}>
                {t('today.range', { low: formatNumber(low), high: formatNumber(high) })}
            </AppText>
        </Card>
    );
}

/** A meal of today's pattern not logged yet: it is only logged after going through it. */
function PendingSlot({ slot, today }: { slot: PatternSlot; today: string }) {
    const { colors } = useTheme();
    const name = slot.label || t(`meal.${slot.meal}`);
    return (
        <Card style={{ gap: spacing.s, borderColor: colors.primary, borderStyle: 'dashed', borderWidth: 1.5 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="heading">{name}</AppText>
                <AppText variant="label" secondary style={{ fontVariant: ['tabular-nums'] }}>
                    {slot.time}
                </AppText>
            </View>
            <AppText variant="caption" secondary numberOfLines={2}>
                {t('today.pattern.pending')}: {slot.items.map((i) => i.name).join(', ')}
            </AppText>
            <View style={{ flexDirection: 'row', gap: spacing.s }}>
                <Button label={t('today.pattern.confirm')} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/confirmar-comida', params: { date: today, meal: slot.meal } })} />
                <Button
                    label={t('today.pattern.skip')}
                    kind="quiet"
                    onPress={() =>
                        showDialog(t('today.pattern.skipTitle', { meal: name.toLowerCase() }), t('today.pattern.skipBody'), [
                            { text: t('common.cancel'), style: 'cancel' },
                            { text: t('today.pattern.skip'), onPress: () => setSkipped(db, today, slot.meal, true) },
                        ])
                    }
                />
            </View>
        </Card>
    );
}

/** Meals of past days left open: a nudge with a way straight to them, never a block. */
function UnclosedBanner({ days, today }: { days: { date: string; meals: string[] }[]; today: string }) {
    const { colors } = useTheme();
    const [first, ...rest] = days;
    const [y, m, d] = first.date.split('-').map(Number);
    const when = first.date === addDays(today, -1) ? t('unclosed.yesterday') : t('unclosed.day', { day: new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long' }) });
    const n = first.meals.length;
    const others = rest.reduce((sum, day) => sum + day.meals.length, 0);
    return (
        <Card style={{ gap: spacing.s, backgroundColor: colors.accentSoft, borderWidth: 0 }}>
            <AppText variant="heading" style={{ color: colors.accentText }}>
                {n === 1 ? t('unclosed.one', { when }) : t('unclosed.many', { n, when })}
            </AppText>
            <AppText variant="caption">{t('unclosed.body')}</AppText>
            {others > 0 ? <AppText variant="caption">{t('unclosed.more', { n: others })}</AppText> : null}
            <Button label={t('unclosed.action')} kind="quiet" style={{ borderColor: colors.accentFill }} onPress={() => router.push({ pathname: '/confirmar-comida', params: { date: first.date, meal: first.meals[0] } })} />
        </Card>
    );
}
