import { useState } from 'react';
import { Alert, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Field } from '../../components/Field';
import { Divider, ListRow } from '../../components/ListRow';
import { Screen } from '../../components/Screen';
import { WeightChart } from '../../components/WeightChart';
import { db } from '../../db/client';
import { useDbQuery } from '../../db/useDbQuery';
import { addDays, localDate } from '../../domain/common/dates';
import { formatNumber, parseDecimal } from '../../domain/common/numbers';
import { trendWeights, weeklyRate } from '../../domain/energy/trend';
import { PHASE_RATES } from '../../domain/targets/phases';
import { averageDailyProtein, isLosingTooFast, isProteinShort, PROTEIN_FLOOR_PER_KG } from '../../domain/targets/warnings';
import { t } from '../../i18n';
import { proteinByDay } from '../../repositories/log';
import { getProfile } from '../../repositories/profile';
import { deleteWeighIn, listWeighIns, saveWeighIn } from '../../repositories/weighIns';
import { spacing, useTheme } from '../../theme/theme';

const signed = (pct: number) => `${pct > 0 ? '+' : ''}${formatNumber(pct, 2)}`;
const dayLabel = (date: string) => date.split('-').reverse().slice(0, 2).join('/');

export default function Progress() {
    const { colors } = useTheme();
    const today = localDate();
    const weighIns = useDbQuery(listWeighIns);
    const profile = useDbQuery(getProfile);
    const todays = weighIns.find((w) => w.date === today);
    const [text, setText] = useState(todays ? formatNumber(todays.kg, 1) : '');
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
    const targetRate = profile?.phase ? (profile.ratePctPerWeek ?? PHASE_RATES[profile.phase].default) : null;

    const confirmDelete = (date: string) =>
        Alert.alert(t('progress.deleteTitle', { date: dayLabel(date) }), undefined, [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('common.delete'), style: 'destructive', onPress: () => deleteWeighIn(db, date) },
        ]);

    return (
        <Screen>
            <AppText variant="title">{t('progress.title')}</AppText>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s }}>
                <Field label={t('progress.weightToday')} suffix="kg" numeric value={text} onChangeText={setText} placeholder="75,0" />
                <Button label={t('progress.save')} disabled={!valid} onPress={() => valid && saveWeighIn(db, today, kg)} />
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
