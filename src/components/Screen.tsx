import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, useTheme } from '../theme/theme';

/** A scrolling page. `pushed` screens (outside the tabs) also keep clear of the bottom edge. */
export function Screen({ children, pushed, footer }: { children: ReactNode; pushed?: boolean; footer?: ReactNode }) {
    const { colors } = useTheme();
    return (
        <SafeAreaView edges={pushed ? ['top', 'bottom'] : ['top']} style={{ flex: 1, backgroundColor: colors.background }}>
            {/* Edge-to-edge Android does not shrink the window for the keyboard: padding lifts the content and footer on both systems. */}
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
                <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.m, gap: spacing.m, paddingBottom: spacing.xxl }}>
                    {children}
                </ScrollView>
                {footer ? <View style={{ paddingHorizontal: spacing.m, paddingBottom: spacing.m, paddingTop: spacing.s, backgroundColor: colors.background }}>{footer}</View> : null}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
