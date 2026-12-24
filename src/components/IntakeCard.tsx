import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { formatNumber } from '../domain/common/numbers';
import { t } from '../i18n';
import type { IntakeDay, IntakeItem } from '../repositories/intakes';
import { radius, spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';

const QUICK_WATER_ML = [250, 500];

type Props = {
    day: IntakeDay;
    /** What was just logged, while it can still be undone. */
    undo: { name: string; onUndo: () => void } | null;
    onWater: (ml: number) => void;
    onOtherWater: () => void;
    onTake: (item: IntakeItem, done: boolean) => void;
    /** Long press: change the amount or the time before logging. */
    onAdjust: (item: IntakeItem) => void;
    onSeeAll: () => void;
    onSetUp: () => void;
};

/** Water, caffeine and supplements of the day, each logged with one tap. */
export function IntakeCard({ day, undo, onWater, onOtherWater, onTake, onAdjust, onSeeAll, onSetUp }: Props) {
    const { colors } = useTheme();
    const { water, caffeine, caffeineItems, supplements } = day;
    const done = supplements.filter((s) => s.done).length;
    const over = caffeine?.level === 'over';
    return (
        <Card style={{ gap: spacing.m }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="heading">{t('intake.title')}</AppText>
                <Pressable accessibilityRole="button" onPress={onSeeAll} hitSlop={spacing.m}>
                    <AppText variant="label" style={{ color: colors.primaryText }}>
                        {t('intake.seeAll')}
                    </AppText>
                </Pressable>
            </View>

            <View style={{ gap: spacing.s }}>
                <Bar label={t('intake.water')} value={t('intake.waterOf', { ml: formatNumber(water.ml), target: formatNumber(water.target) })} share={water.ml / water.target} color={colors.fiber} track={colors.fiberTrack} />
                <Pills>
                    {QUICK_WATER_ML.map((ml) => (
                        <Pill key={ml} label={`+${ml} ml`} onPress={() => onWater(ml)} />
                    ))}
                    <Pill label={t('intake.other')} accessibilityLabel={t('intake.otherWater')} onPress={onOtherWater} />
                </Pills>
            </View>

            {caffeine ? (
                <View style={{ gap: spacing.s }}>
                    <Bar
                        label={t('intake.caffeine')}
                        value={t('intake.caffeineOf', { mg: formatNumber(caffeine.mg), limit: formatNumber(caffeine.limit) })}
                        share={caffeine.mg / caffeine.limit}
                        color={over ? colors.overFill : colors.carbs}
                        track={colors.carbsTrack}
                    />
                    {caffeine.level !== 'ok' ? <Notice text={t(over ? 'intake.caffeineOver' : 'intake.caffeineNear', { limit: formatNumber(caffeine.limit) })} /> : null}
                    {caffeine.bigDose ? <Notice text={t('intake.caffeineBigDose')} /> : null}
                    {caffeineItems.length > 0 ? (
                        <Pills>
                            {caffeineItems.map((item) => (
                                <Pill key={item.id} label={`+ ${item.name}`} onPress={() => onTake(item, false)} onLongPress={() => onAdjust(item)} />
                            ))}
                        </Pills>
                    ) : null}
                </View>
            ) : null}

            {supplements.length > 0 ? (
                <View style={{ gap: spacing.s }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <AppText variant="label">{t('intake.supplements')}</AppText>
                        <AppText variant="label" secondary>
                            {t('intake.doneOf', { n: done, total: supplements.length })}
                        </AppText>
                    </View>
                    <Pills>
                        {supplements.map(({ item, doses, done: isDone }) => (
                            <Pill
                                key={item.id}
                                label={item.dosesPerDay > 1 ? `${item.name} ${Math.round(doses)}/${item.dosesPerDay}` : item.name}
                                done={isDone}
                                onPress={() => onTake(item, isDone)}
                                onLongPress={() => onAdjust(item)}
                            />
                        ))}
                    </Pills>
                    {day.vitaminDHigh ? <Notice text={t('intake.vitaminDHigh')} /> : null}
                </View>
            ) : null}

            {undo ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s, backgroundColor: colors.onTargetSoft, borderRadius: radius.m, paddingLeft: spacing.m }} accessibilityLiveRegion="polite">
                    <AppText variant="label" style={{ flex: 1, color: colors.onTargetText }}>
                        {t('intake.logged', { name: undo.name })}
                    </AppText>
                    <Pressable accessibilityRole="button" onPress={undo.onUndo} style={{ minHeight: TOUCH_TARGET, paddingHorizontal: spacing.m, justifyContent: 'center' }}>
                        <AppText variant="heading" style={{ color: colors.onTargetText }}>
                            {t('intake.undo')}
                        </AppText>
                    </Pressable>
                </View>
            ) : null}

            {supplements.length === 0 && caffeineItems.length === 0 ? (
                <Button label={t('intake.setUp')} kind="quiet" onPress={onSetUp} />
            ) : (
                <AppText variant="caption" secondary>
                    {t('intake.holdHint')}
                </AppText>
            )}
        </Card>
    );
}

function Bar({ label, value, share, color, track }: { label: string; value: string; share: number; color: string; track: string }) {
    return (
        <View style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="label">{label}</AppText>
                <AppText variant="label" secondary style={{ fontVariant: ['tabular-nums'] }}>
                    {value}
                </AppText>
            </View>
            <View style={{ height: 8, borderRadius: radius.round, backgroundColor: track, overflow: 'hidden' }}>
                <View style={{ width: `${Math.min(1, share) * 100}%`, height: '100%', borderRadius: radius.round, backgroundColor: color }} />
            </View>
        </View>
    );
}

function Pills({ children }: { children: React.ReactNode }) {
    return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s }}>{children}</View>;
}

function Pill({ label, done, accessibilityLabel, onPress, onLongPress }: { label: string; done?: boolean; accessibilityLabel?: string; onPress: () => void; onLongPress?: () => void }) {
    const { colors } = useTheme();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? label}
            accessibilityState={done == null ? undefined : { checked: done }}
            onPress={onPress}
            onLongPress={onLongPress}
            style={({ pressed }) => ({
                minHeight: TOUCH_TARGET,
                maxWidth: '100%',
                paddingHorizontal: spacing.m,
                borderRadius: radius.round,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.xs,
                backgroundColor: done ? colors.onTargetSoft : colors.surface,
                borderWidth: 1.5,
                borderColor: done ? colors.onTargetFill : colors.controlLine,
                opacity: pressed ? 0.6 : 1,
            })}
        >
            {done ? <Ionicons name="checkmark" size={18} color={colors.onTargetText} /> : null}
            <AppText variant="label" numberOfLines={1} style={{ flexShrink: 1, color: done ? colors.onTargetText : colors.text }}>
                {label}
            </AppText>
        </Pressable>
    );
}

function Notice({ text }: { text: string }) {
    const { colors } = useTheme();
    return (
        <AppText variant="caption" style={{ color: colors.overText }}>
            {text}
        </AppText>
    );
}
