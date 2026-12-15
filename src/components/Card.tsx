import { View, ViewProps } from 'react-native';
import { radius, spacing, useTheme } from '../theme/theme';

/** A white card with a thin line, or a soft or saffron fill with `tone`. */
export function Card({ style, tone = 'surface', ...rest }: ViewProps & { tone?: 'surface' | 'hero' }) {
    const { colors } = useTheme();
    const hero = tone === 'hero';
    return (
        <View
            style={[
                {
                    backgroundColor: hero ? colors.primaryFill : colors.surface,
                    borderColor: colors.line,
                    borderWidth: hero ? 0 : 1,
                    borderRadius: hero ? radius.xl : radius.l,
                    padding: hero ? spacing.l : spacing.m,
                },
                style,
            ]}
            {...rest}
        />
    );
}
