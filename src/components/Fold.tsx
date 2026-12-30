import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Card } from './Card';

/** A card that shows what is inside only when it is opened: for what is optional. */
export function Fold({ title, startOpen = false, children }: { title: string; startOpen?: boolean; children: ReactNode }) {
    const { colors } = useTheme();
    const [open, setOpen] = useState(startOpen);
    return (
        <Card style={{ paddingVertical: spacing.xs, gap: spacing.s }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s, minHeight: TOUCH_TARGET }}>
                <AppText variant="heading" style={{ flex: 1 }}>
                    {title}
                </AppText>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
            </Pressable>
            {open ? <View style={{ gap: spacing.m, paddingBottom: spacing.m }}>{children}</View> : null}
        </Card>
    );
}
