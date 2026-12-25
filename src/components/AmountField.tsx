import { type ComponentProps } from 'react';
import { View } from 'react-native';
import type { AmountUnit } from '../domain/nutrition/liquid';
import { spacing } from '../theme/theme';
import { AppText } from './AppText';
import { Chips } from './Chips';
import { Field } from './Field';

type FieldProps = Omit<ComponentProps<typeof Field>, 'suffix' | 'numeric' | 'hideLabel'>;
type UnitProps<T extends string> = FieldProps & { units: readonly T[]; unit: T; onUnit: (unit: T) => void };

/** A number and its unit to choose. The label takes the whole width, over the buttons too: a food's name needs it. */
export function UnitField<T extends string>({ units, unit, onUnit, ...field }: UnitProps<T>) {
    return (
        <View style={{ flex: 1, gap: spacing.xs }}>
            <AppText variant="label" secondary>
                {field.label}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s }}>
                <Field {...field} hideLabel numeric />
                <View style={{ flexShrink: 0 }}>
                    <Chips<T> options={units.map((u) => ({ value: u, label: u }))} value={unit} onChange={onUnit} />
                </View>
            </View>
        </View>
    );
}

type AmountProps = FieldProps & { density?: number | null; unit: AmountUnit; onUnit: (unit: AmountUnit) => void };

/** An amount of a food: in grams or, for one measured by volume, in ml or grams. */
export function AmountField({ density, unit, onUnit, ...field }: AmountProps) {
    if (!density) return <Field {...field} numeric suffix="g" />;
    return <UnitField<AmountUnit> {...field} units={['ml', 'g']} unit={unit} onUnit={onUnit} />;
}
