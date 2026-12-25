import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { confirmIncompleteDay } from '../../components/confirmIncompleteDay';
import { Field } from '../../components/Field';
import { Divider, ListRow } from '../../components/ListRow';
import { Screen } from '../../components/Screen';
import { WeightChart } from '../../components/WeightChart';
import { db } from '../../db/client';
import { useDbQuery } from '../../db/useDbQuery';
import { addDays } from '../../domain/common/dates';
import { formatNumber, parseDecimal } from '../../domain/common/numbers';
import { MAX_WEEKLY_STEP, MIN_LOGGED_DAYS, MIN_WEIGH_INS, WINDOW_DAYS } from '../../domain/energy/adaptive';
import { trendWeights, weeklyRate } from '../../domain/energy/trend';
import { PHASE_RATES } from '../../domain/targets/phases';
import { averageDailyProtein, isLosingTooFast, isProteinShort, PROTEIN_FLOOR_PER_KG } from '../../domain/targets/warnings';
import { useToday } from '../../hooks/useToday';
import { t } from '../../i18n';
import { listIncompleteDays } from '../../repositories/incompleteDays';
import { kcalByDay, proteinByDay } from '../../repositories/log';
import { getProfile } from '../../repositories/profile';
import { currentTargets } from '../../repositories/targets';
import { listWeighIns } from '../../repositories/weighIns';
import { logWeighIn, removeWeighIn } from '../../sharing/weight';
import { showDialog } from '../../store/dialog';
import { radius, spacing, TOUCH_TARGET, useTheme } from '../../theme/theme';

const signed = (pct: number) => `${pct > 0 ? '+' : ''}${formatNumber(pct, 2)}`;
const dayLabel = (date: string) => date.split('-').reverse().slice(0, 2).join('/');

export default function Progress() {
    const { colors } = useTheme();
    const today = useToday();
    const weighIns = useDbQuery(listWeighIns);
    const profile = useDbQuery(getProfile);
    const todays = weighIns.find((w) => w.date === today);
    // Null until the user types: the field follows a weigh-in that arrives from another app.
    const [typed, setTyped] = useState<string | null>(null);
    // A new day starts with its own weigh-in, not with the number typed the day before.
    const [day, setDay] = useState(today);
    if (day !== today) {
        setDay(today);
        setTyped(null);
    }
    const text = typed ?? (todays ? formatNumber(todays.kg, 1) : '');
    const kg = parseDecimal(text);
    const valid = kg != null && kg >= 30 && kg <= 300;

    const trend = trendWeights(weighIns);
    const rate = weeklyRate(trend);
    const recent = weighIns.filter((w) => w.date >= addDays(today, -60));
    const recentTrend = trend.filter((w) => w.date >= addDays(today, -60));
    // Whole days only: today is still being logged.
    const lastWeek = useDbQuery((d) => proteinByDay(d, addDays(today, -7), addDays(today, -1)));
    const avgProtein = averageDailyProtein(lastWeek);
    const trendKg = trend.at(-1)?.kg;
    const fastLoss = isLosingTooFast(rate);
    const proteinShort = trendKg != null && isProteinShort(avgProtein, trendKg);
    const current = useDbQuery((d) => currentTargets(d, today));
    const targetRate = profile?.phase ? (profile.ratePctPerWeek ?? PHASE_RATES[profile.phase].default) : null;

    const save = () => {
        if (!valid) return;
        logWeighIn(db, today, kg);
        setTyped(null);
    };

    const confirmDelete = (date: string) =>
        showDialog(t('progress.deleteTitle', { date: dayLabel(date) }), undefined, [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('common.delete'), style: 'destructive', onPress: () => removeWeighIn(db, date) },
        ]);

    return (
        <Screen>
            <AppText variant="title">{t('progress.title')}</AppText>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s }}>
                <Field label={t('progress.weightToday')} suffix="kg" numeric value={text} onChangeText={setTyped} placeholder="75,0" />
                <Button label={t('progress.save')} disabled={!valid || typed == null} onPress={save} />
            </View>

            {trend.length > 0 ? (
                <Card tone="hero" style={{ gap: spacing.xs }}>
                    <AppText variant="label" style={{ color: colors.onFill }}>
                        {t('progress.trend')}
                    </AppText>
                    <AppText variant="display" style={{ color: colors.onFill }}>
                        {formatNumber(trend.at(-1)!.kg, 1)} kg
                    </AppText>
                    <AppText variant="caption" style={{ color: colors.onFill }}>
                        {t('progress.trendHint')}
                    </AppText>
                </Card>
            ) : (
                <AppText secondary>{t('progress.empty')}</AppText>
            )}

            {recent.length > 1 ? (
                <Card>
                    <WeightChart weighIns={recent} trend={recentTrend} />
                </Card>
            ) : null}

            {trend.length > 0 ? (
                <Card style={{ gap: spacing.xs }}>
                    <AppText variant="label" secondary>
                        {t('progress.rate')}
                    </AppText>
                    {rate != null ? (
                        <AppText variant="title">{t('progress.rateValue', { rate: signed(rate * 100) })}</AppText>
                    ) : (
                        <AppText secondary>{t('progress.rateNotYet')}</AppText>
                    )}
                    {targetRate != null ? (
                        <AppText variant="caption" secondary>
                            {t('progress.rateTarget', { rate: signed(targetRate) })}
                        </AppText>
                    ) : null}
                </Card>
            ) : null}

            {current ? <MaintenanceCard current={current} today={today} /> : null}

            {fastLoss || proteinShort ? (
                <Card style={{ gap: spacing.s, backgroundColor: colors.accentSoft, borderWidth: 0 }}>
                    {fastLoss ? <AppText style={{ color: colors.text }}>{t('progress.fastLoss')}</AppText> : null}
                    {proteinShort ? (
                        <AppText style={{ color: colors.text }}>
                            {t('progress.proteinShort', { protein: formatNumber(avgProtein!), floor: formatNumber(PROTEIN_FLOOR_PER_KG * trendKg!) })}
                        </AppText>
                    ) : null}
                </Card>
            ) : null}

            {weighIns.length > 0 ? (
                <Card style={{ paddingVertical: 4 }}>
                    <AppText variant="heading" style={{ paddingTop: spacing.s }}>
                        {t('progress.history')}
                    </AppText>
                    {[...weighIns]
                        .reverse()
                        .slice(0, 14)
                        .map((w, i) => (
                            <View key={w.date}>
                                {i > 0 ? <Divider /> : null}
                                <ListRow
                                    title={dayLabel(w.date)}
                                    right={<AppText variant="label" style={{ fontVariant: ['tabular-nums'] }}>{formatNumber(w.kg, 1)} kg</AppText>}
                                    onLongPress={() => confirmDelete(w.date)}
                                    accessibilityHint={t('today.deleteHint')}
                                />
                            </View>
                        ))}
                </Card>
            ) : null}
        </Screen>
    );
}

const round10 = (n: number) => Math.round(n / 10) * 10;

/** Maintenance measured from logs and trend weight, or what is still missing to measure it. */
function MaintenanceCard({ current, today }: { current: NonNullable<ReturnType<typeof currentTargets>>; today: string }) {
    const { targets, adaptive } = current;
    const { recent } = adaptive;
    const measured = targets.maintenanceSource === 'data';
    // Only worth saying when the last 3 weeks point somewhere the gradual step has not reached yet.
    const pending = measured && recent.measured != null && Math.abs(recent.measured - adaptive.kcal) >= 50;
    return (
        <Card style={{ gap: spacing.xs }}>
            <AppText variant="label" secondary>
                {t('progress.maintenance')}
            </AppText>
            <AppText variant="title">{t('progress.maintenanceValue', { kcal: formatNumber(targets.maintenance) })}</AppText>
            <AppText variant="caption" secondary>
                {measured
                    ? t('progress.maintenanceData', { date: dayLabel(adaptive.nextUpdate) })
                    : recent.enough
                      ? t('progress.maintenanceReady', { date: dayLabel(adaptive.nextUpdate) })
                      : t('progress.maintenanceFormula', { days: MIN_LOGGED_DAYS, weighIns: MIN_WEIGH_INS, logged: recent.loggedDays === 1 ? t('count.day') : t('count.days', { n: recent.loggedDays }), weighed: recent.weighIns === 1 ? t('count.weighIn') : t('count.weighIns', { n: recent.weighIns }) })}
            </AppText>
            {pending ? (
                <AppText variant="caption" secondary>
                    {t('progress.maintenanceTrend', { kcal: formatNumber(round10(recent.measured!)), step: MAX_WEEKLY_STEP })}
                </AppText>
            ) : null}
            <AppText variant="caption">{t('progress.validDays', { days: recent.loggedDays, total: WINDOW_DAYS })}</AppText>
            {recent.markedDays > 0 ? <AppText variant="caption">{t('progress.markedDays', { days: recent.markedDays })}</AppText> : null}
            {recent.missingDays > 0 ? <AppText variant="caption">{t('progress.missingDays', { days: recent.missingDays })}</AppText> : null}
            {recent.incompleteDays > 0 ? <AppText variant="caption">{t('progress.incompleteDays', { days: recent.incompleteDays })}</AppText> : null}
            <LastDays today={today} />
        </Card>
    );
}

/** The last 7 whole days: tap one to mark it as incomplete or to count it again. */
function LastDays({ today }: { today: string }) {
    const { colors } = useTheme();
    const from = addDays(today, -7);
    const to = addDays(today, -1);
    const logged = new Set(useDbQuery((d) => kcalByDay(d, from, to)).map((d) => d.date));
    const marked = new Set(useDbQuery((d) => listIncompleteDays(d, from, to)));
    const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
    return (
        <View style={{ gap: spacing.xs, marginTop: spacing.s }}>
            <AppText variant="caption" secondary>
                {t('progress.lastDays')}
            </AppText>
            <View style={{ flexDirection: 'row', gap: 4 }}>
                {days.map((date) => {
                    const isMarked = marked.has(date);
                    const state = isMarked ? 'marked' : logged.has(date) ? 'logged' : 'empty';
                    return (
                        <Pressable
                            key={date}
                            accessibilityRole="button"
                            accessibilityLabel={t(`progress.day.${state}`, { date: dayLabel(date) })}
                            onPress={() => confirmIncompleteDay(date, dayLabel(date), isMarked)}
                            style={({ pressed }) => ({
                                flex: 1,
                                minHeight: TOUCH_TARGET,
                                borderRadius: radius.s,
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderWidth: state === 'empty' ? 1.5 : 0,
                                borderColor: colors.controlLine,
                                backgroundColor: state === 'marked' ? colors.accentSoft : state === 'logged' ? colors.onTargetSoft : 'transparent',
                                opacity: pressed ? 0.7 : 1,
                            })}
                        >
                            <AppText
                                variant="label"
                                style={{
                                    fontVariant: ['tabular-nums'],
                                    color: state === 'marked' ? colors.accentText : state === 'logged' ? colors.onTargetText : colors.textSecondary,
                                    textDecorationLine: state === 'marked' ? 'line-through' : 'none',
                                }}
                            >
                                {dayLabel(date)}
                            </AppText>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}
