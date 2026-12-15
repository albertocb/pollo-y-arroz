import { View, ViewProps } from 'react-native';
import { radius, spacing, useTheme } from '../theme/theme';

export function Card({ style, ...rest }: ViewProps) {
    const { colors } = useTheme();
    return (
        <View
            style={[
                { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.l, padding: spacing.l },
                style,
            ]}
            {...rest}
        />
    );
}
