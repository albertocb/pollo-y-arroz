import { View } from 'react-native';
import { radius, spacing, useTheme } from '../theme/theme';
import { AppText } from './AppText';

export function MacroBar({ label, eaten, target, color }: { label: string; eaten: number; target: number; color: string }) {
    const { colors } = useTheme();
    const p = target > 0 ? Math.min(1, eaten / target) : 0;
    return (
        <View style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="label">{label}</AppText>
                <AppText variant="label" secondary style={{ fontVariant: ['tabular-nums'] }}>
                    {Math.round(eaten)} / {Math.round(target)} g
                </AppText>
            </View>
            <View style={{ height: 10, borderRadius: radius.round, backgroundColor: colors.border, overflow: 'hidden' }}>
                <View style={{ width: `${p * 100}%`, height: '100%', borderRadius: radius.round, backgroundColor: color }} />
            </View>
        </View>
    );
}
