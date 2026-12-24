import { Pressable, View } from 'react-native';
import { db } from '../db/client';
import { formatNumber } from '../domain/common/numbers';
import type { WeekSplit } from '../domain/targets/trainingSplit';
import { t } from '../i18n';
import { setDayTraining } from '../repositories/training';
import { radius, spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Card } from './Card';
import { Chips } from './Chips';

const kcal10 = (n: number) => formatNumber(Math.round(n / 10) * 10);

/**
 * Whether today is a training or a rest day, and the target of each day of
 * the week. Today and the days left can be changed; days gone by cannot.
 */
export function DayTypeCard({ split, today }: { split: WeekSplit; today: string }) {
    const { colors } = useTheme();
    const letters = t('week.days').split(',');
    const names = t('week.dayNames').split(',');
    return (
        <Card style={{ gap: spacing.s }}>
            <AppText variant="heading">{t('split.today')}</AppText>
            <Chips<'training' | 'rest'>
                options={[
                    { value: 'training', label: t('split.training') },
                    { value: 'rest', label: t('split.rest') },
                ]}
                value={split.today.training ? 'training' : 'rest'}
                onChange={(v) => setDayTraining(db, today, v === 'training', today)}
            />
            <View style={{ flexDirection: 'row', gap: 4 }}>
                {split.days.map((day, i) => {
                    const past = day.date < today;
                    const isToday = day.date === today;
                    return (
                        <Pressable
                            key={day.date}
                            disabled={past}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: past }}
                            accessibilityLabel={t('split.day', { day: names[i], kind: t(day.training == null ? 'split.before' : day.training ? 'split.training' : 'split.rest'), kcal: kcal10(day.kcal) })}
                            accessibilityHint={past ? undefined : t('split.dayHint')}
                            onPress={() => setDayTraining(db, day.date, !day.training, today)}
                            style={({ pressed }) => ({
                                flex: 1,
                                minHeight: TOUCH_TARGET + 8,
                                borderRadius: radius.s,
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderWidth: 1.5,
                                borderColor: isToday ? colors.primary : day.training == null ? 'transparent' : day.training ? colors.primarySoft : colors.controlLine,
                                backgroundColor: day.training ? colors.primarySoft : 'transparent',
                                opacity: pressed ? 0.7 : past ? 0.55 : 1,
                            })}
                        >
                            <AppText variant="label">{letters[i]}</AppText>
                            <AppText variant="caption" numberOfLines={1} adjustsFontSizeToFit style={{ fontVariant: ['tabular-nums'] }}>
                                {kcal10(day.kcal)}
                            </AppText>
                        </Pressable>
                    );
                })}
            </View>
            <AppText variant="caption" secondary>
                {t('split.average', { kcal: kcal10(split.average) })}
            </AppText>
            {split.days.some((d) => d.training == null) ? <AppText variant="caption">{t('split.beforeNote')}</AppText> : null}
            {split.flat ? <AppText variant="caption">{t(`split.flat.${split.flat}`)}</AppText> : null}
        </Card>
    );
}
