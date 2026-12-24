import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { fonts, radius, spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';

/**
 * Main action: soft saffron fill with ink text. `quiet` is an outlined secondary
 * action. `filled` gives the other kinds a soft fill instead of the outline, as
 * in dialogs: coral for `danger`, warm beige for `quiet`.
 */
export function Button({ label, kind = 'main', filled, disabled, style, ...rest }: PressableProps & { label: string; kind?: 'main' | 'quiet' | 'danger'; filled?: boolean; style?: StyleProp<ViewStyle> }) {
    const { colors } = useTheme();
    const main = kind === 'main';
    const solid = main || !!filled;
    const fill = { main: colors.primaryFill, danger: colors.accentFill, quiet: colors.neutralFill }[kind];
    // Saffron and coral are light in both themes, so their text is always ink.
    const textColor = main || (filled && kind === 'danger') ? colors.onFill : kind === 'danger' ? colors.overText : colors.text;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !!disabled }}
            disabled={disabled}
            style={({ pressed }) => [
                {
                    minHeight: TOUCH_TARGET + 4,
                    borderRadius: radius.m,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: spacing.l,
                    backgroundColor: solid ? fill : 'transparent',
                    borderWidth: solid ? 0 : 1.5,
                    borderColor: kind === 'danger' ? colors.overFill : colors.controlLine,
                    opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
                },
                style,
            ]}
            {...rest}
        >
            <AppText style={{ fontFamily: fonts.extrabold, fontSize: 16, color: textColor }}>{label}</AppText>
        </Pressable>
    );
}
