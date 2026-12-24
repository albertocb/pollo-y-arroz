import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { fonts, radius, spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';

/** Main action: soft saffron fill with ink text. `quiet` is an outlined secondary action. */
export function Button({ label, kind = 'main', disabled, style, ...rest }: PressableProps & { label: string; kind?: 'main' | 'quiet' | 'danger'; style?: StyleProp<ViewStyle> }) {
    const { colors } = useTheme();
    const main = kind === 'main';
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
                    backgroundColor: main ? colors.primaryFill : 'transparent',
                    borderWidth: main ? 0 : 1.5,
                    borderColor: kind === 'danger' ? colors.overFill : colors.controlLine,
                    opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
                },
                style,
            ]}
            {...rest}
        >
            <AppText style={{ fontFamily: fonts.extrabold, fontSize: 16, color: main ? colors.onFill : kind === 'danger' ? colors.overText : colors.text }}>{label}</AppText>
        </Pressable>
    );
}
