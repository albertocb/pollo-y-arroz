import { Pressable, View } from 'react-native';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { localDate } from '../domain/common/dates';
import { t } from '../i18n';
import { getTrainingPlan, setTrainingSplit, setTrainingWeekdays } from '../repositories/training';
import { radius, spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Chips } from './Chips';

/** Turns the split between training and rest days on or off, and picks the usual training days. */
export function TrainingSettings() {
    const { colors } = useTheme();
    const { since, weekdays } = useDbQuery(getTrainingPlan);
    const letters = t('week.days').split(',');
    const names = t('week.dayNames').split(',');
    return (
        <>
            <AppText variant="heading">{t('split.title')}</AppText>
            <View style={{ gap: spacing.s }}>
                <Chips<'on' | 'off'>
                    options={[
                        { value: 'on', label: t('split.on') },
                        { value: 'off', label: t('split.off') },
                    ]}
                    value={since ? 'on' : 'off'}
                    onChange={(v) => setTrainingSplit(db, v === 'on', localDate())}
                />
                {since ? (
                    <>
                        <AppText variant="label" secondary>
                            {t('split.weekdays')}
                        </AppText>
                        <View style={{ flexDirection: 'row', gap: 4 }}>
                            {letters.map((letter, i) => {
                                const day = i + 1;
                                const checked = weekdays.includes(day);
                                return (
                                    <Pressable
                                        key={day}
                                        accessibilityRole="checkbox"
                                        accessibilityState={{ checked }}
                                        accessibilityLabel={names[i]}
                                        onPress={() => setTrainingWeekdays(db, checked ? weekdays.filter((d) => d !== day) : [...weekdays, day], localDate())}
                                        style={{
                                            flex: 1,
                                            minHeight: TOUCH_TARGET,
                                            borderRadius: radius.s,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            borderWidth: 1.5,
                                            borderColor: checked ? colors.primary : colors.controlLine,
                                            backgroundColor: checked ? colors.primaryFill : colors.surface,
                                        }}
                                    >
                                        <AppText variant="label" style={{ color: checked ? colors.onFill : colors.text }}>
                                            {letter}
                                        </AppText>
                                    </Pressable>
                                );
                            })}
                        </View>
                        {weekdays.length === 0 ? <AppText variant="caption">{t('split.pickDays')}</AppText> : null}
                    </>
                ) : null}
                <AppText variant="caption" secondary>
                    {t('split.hint')}
                </AppText>
            </View>
        </>
    );
}
