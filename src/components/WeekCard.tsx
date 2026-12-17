import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { SlotState } from '../domain/patterns/patterns';
import { t } from '../i18n';
import type { Week } from '../repositories/patterns';
import { radius, spacing, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Card } from './Card';

const DOT = 14;

function Dot({ state }: { state: SlotState }) {
    const { colors } = useTheme();
    if (state === 'skipped') return <View style={{ width: DOT, height: 3, borderRadius: 2, backgroundColor: colors.textSecondary }} />;
    if (state === 'none') return <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.line }} />;
    const fill = state === 'logged' ? colors.onTargetFill : state === 'extra' ? colors.accentFill : 'transparent';
    return <View style={{ width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: fill, borderWidth: state === 'pending' ? 2 : 0, borderColor: colors.primary }} />;
}

/**
 * Monday to Sunday at a glance: one dot per meal and day. A pending dot opens
 * that meal to go through and confirm; nothing is ever filled in by itself.
 */
export function WeekCard({ week, today }: { week: Week; today: string }) {
    const { colors } = useTheme();
    const letters = t('week.days').split(',');
    if (week.rows.length === 0) return null;
    return (
        <Card style={{ gap: spacing.s }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="heading">{t('week.title')}</AppText>
                <Pressable accessibilityRole="button" onPress={() => router.push('/patrones')} hitSlop={12}>
                    <AppText variant="label" style={{ color: colors.primaryText }}>
                        {t('week.edit')}
                    </AppText>
                </Pressable>
            </View>
            <View style={{ flexDirection: 'row' }}>
                <View style={{ width: 84 }} />
                {week.days.map((d, i) => (
                    <View key={d} style={{ flex: 1, alignItems: 'center' }}>
                        <View style={{ paddingHorizontal: 6, borderRadius: radius.round, backgroundColor: d === today ? colors.primarySoft : 'transparent' }}>
                            <AppText variant="label" secondary={d !== today}>
                                {letters[i]}
                            </AppText>
                        </View>
                    </View>
                ))}
            </View>
            {week.rows.map((row) => (
                <View key={row.meal} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 32 }}>
                    <AppText variant="caption" secondary numberOfLines={2} style={{ width: 84 }}>
                        {row.label || t(`meal.${row.meal}`)}
                    </AppText>
                    {row.states.map((state, i) => {
                        const date = week.days[i];
                        const open = (state === 'pending' || state === 'skipped') && date <= today;
                        return (
                            <Pressable
                                key={date}
                                disabled={!open}
                                accessibilityRole={open ? 'button' : undefined}
                                accessibilityLabel={`${row.label || t(`meal.${row.meal}`)} ${letters[i]}: ${state === 'none' ? '' : t(`week.${state}`)}`}
                                onPress={() => router.push({ pathname: '/confirmar-comida', params: { date, meal: row.meal } })}
                                style={{ flex: 1, height: 32, alignItems: 'center', justifyContent: 'center' }}
                            >
                                <Dot state={state} />
                            </Pressable>
                        );
                    })}
                </View>
            ))}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.m, rowGap: spacing.xs, marginTop: spacing.xs }}>
                {(['logged', 'pending', 'skipped', 'extra'] as const).map((s) => (
                    <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                        <Dot state={s} />
                        <AppText variant="caption" secondary>
                            {t(`week.${s}`)}
                        </AppText>
                    </View>
                ))}
            </View>
        </Card>
    );
}
