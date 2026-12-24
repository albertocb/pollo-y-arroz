import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';

/** A tappable row inside a card: title, optional detail and a value or chevron on the right. */
export function ListRow({ title, detail, warning, right, onPress, onLongPress, accessibilityHint }: { title: string; detail?: string; /** An alert about it, such as an allergen the user has. */ warning?: string | null; right?: ReactNode; onPress?: () => void; onLongPress?: () => void; accessibilityHint?: string }) {
    const { colors } = useTheme();
    return (
        <Pressable
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityHint={accessibilityHint}
            onPress={onPress}
            onLongPress={onLongPress}
            disabled={!onPress && !onLongPress}
            style={({ pressed }) => ({ minHeight: TOUCH_TARGET + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.m, paddingVertical: spacing.s, opacity: pressed ? 0.6 : 1 })}
        >
            <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="heading" numberOfLines={2}>
                    {title}
                </AppText>
                {detail ? (
                    <AppText variant="caption" secondary numberOfLines={2}>
                        {detail}
                    </AppText>
                ) : null}
                {warning ? (
                    <AppText variant="caption" style={{ color: colors.overText }}>
                        {warning}
                    </AppText>
                ) : null}
            </View>
            {right ?? (onPress ? <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} /> : null)}
        </Pressable>
    );
}

export function Divider() {
    const { colors } = useTheme();
    return <View style={{ height: 1, backgroundColor: colors.line }} />;
}
