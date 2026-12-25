import { type ComponentProps } from 'react';
import { View } from 'react-native';
import type { AmountUnit } from '../domain/nutrition/liquid';
import { spacing } from '../theme/theme';
import { Chips } from './Chips';
import { Field } from './Field';

type Props = Omit<ComponentProps<typeof Field>, 'suffix' | 'numeric'> & { density?: number | null; unit: AmountUnit; onUnit: (unit: AmountUnit) => void };

/** An amount of a food: in grams or, for one measured by volume, in ml or grams. */
export function AmountField({ density, unit, onUnit, ...field }: Props) {
    if (!density) return <Field {...field} numeric suffix="g" />;
    return (
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s }}>
            <Field {...field} numeric />
            <View style={{ flexShrink: 0, paddingBottom: 6 }}>
                <Chips<AmountUnit> options={(['ml', 'g'] as const).map((u) => ({ value: u, label: u }))} value={unit} onChange={onUnit} />
            </View>
        </View>
    );
}
