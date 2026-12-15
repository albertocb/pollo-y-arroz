import { ScrollView, ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, useTheme } from '../theme/theme';

export function Screen({ children }: ViewProps) {
    const { colors } = useTheme();
    return (
        <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
            <ScrollView contentContainerStyle={{ padding: spacing.m, gap: spacing.m }}>{children}</ScrollView>
        </SafeAreaView>
    );
}
