import { TextInput, TextInputProps, View } from 'react-native';
import { radius, spacing, TOUCH_TARGET, typography, useTheme } from '../theme/theme';
import { AppText } from './AppText';

/**
 * How far the input reaches past its box, above and below. Android scrolls the
 * focused input above the keyboard, not the box around it: without this the
 * bottom border stays hidden.
 */
const REVEAL = 6;

/** A labelled text box. Numbers get the numeric keyboard straight away with `numeric`. With `hideLabel` the label is only read aloud: it is drawn elsewhere. */
export function Field({ label, hideLabel, suffix, numeric, error, style, ...rest }: TextInputProps & { label: string; hideLabel?: boolean; suffix?: string; numeric?: boolean; error?: string | null }) {
    const { colors } = useTheme();
    return (
        <View style={{ gap: spacing.xs, flex: 1 }}>
            {hideLabel ? null : (
                <AppText variant="label" secondary>
                    {label}
                </AppText>
            )}
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    minHeight: TOUCH_TARGET + 4,
                    borderRadius: radius.s,
                    borderWidth: 1.5,
                    borderColor: error ? colors.overFill : colors.controlLine,
                    backgroundColor: colors.surface,
                    paddingHorizontal: spacing.m,
                }}
            >
                <TextInput
                    accessibilityLabel={label}
                    keyboardType={numeric ? 'decimal-pad' : 'default'}
                    placeholderTextColor={colors.placeholder}
                    cursorColor={colors.primary}
                    selectionColor={colors.primarySoft}
                    selectionHandleColor={colors.primary}
                    style={[typography.body, { flex: 1, color: colors.text, fontSize: 17, minHeight: TOUCH_TARGET + 1 + 2 * REVEAL, marginVertical: -REVEAL, paddingVertical: spacing.s, fontVariant: ['tabular-nums'] }, style]}
                    {...rest}
                />
                {suffix ? <AppText secondary>{suffix}</AppText> : null}
            </View>
            {error ? (
                <AppText variant="caption" style={{ color: colors.overText }}>
                    {error}
                </AppText>
            ) : null}
        </View>
    );
}
