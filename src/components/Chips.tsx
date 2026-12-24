import { Pressable, View } from 'react-native';
import { radius, spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';

export type ChipOption<T> = { value: T; label: string };

/** Single choice: the selected chip gets the soft saffron fill and a saffron outline. */
export function Chips<T extends string | number>({ options, value, onChange }: { options: ChipOption<T>[]; value: T | null | undefined; onChange: (value: T) => void }) {
    const { colors } = useTheme();
    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s }} accessibilityRole="radiogroup">
            {options.map((o) => {
                const selected = o.value === value;
                return (
                    <Pressable
                        key={String(o.value)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        onPress={() => onChange(o.value)}
                        style={{
                            minHeight: TOUCH_TARGET - 8,
                            paddingHorizontal: spacing.m,
                            borderRadius: radius.round,
                            justifyContent: 'center',
                            backgroundColor: selected ? colors.primaryFill : colors.surface,
                            borderWidth: 1.5,
                            borderColor: selected ? colors.primary : colors.controlLine,
                        }}
                        hitSlop={4}
                    >
                        <AppText variant="label" style={{ color: selected ? colors.onFill : colors.text }}>
                            {o.label}
                        </AppText>
                    </Pressable>
                );
            })}
        </View>
    );
}
