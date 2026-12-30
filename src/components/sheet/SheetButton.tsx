import { Pressable } from 'react-native';
import { sheet, spacing, TOUCH_TARGET } from '../../theme/theme';
import { SheetText } from './SheetText';

/** A button drawn with the pen of the sheet. `marked` goes over the main one with a marker. */
export function SheetButton({ label, marked, danger, onPress }: { label: string; marked?: boolean; danger?: boolean; onPress: () => void }) {
    const ink = danger ? sheet.title : sheet.ink;
    return (
        <Pressable
            accessibilityRole="button"
            onPress={onPress}
            style={({ pressed }) => ({
                minHeight: TOUCH_TARGET + 4,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: spacing.m,
                paddingVertical: spacing.s,
                borderWidth: 2,
                borderColor: ink,
                backgroundColor: marked ? sheet.markers[0] : sheet.background,
                borderTopLeftRadius: 16,
                borderTopRightRadius: 10,
                borderBottomRightRadius: 18,
                borderBottomLeftRadius: 8,
                opacity: pressed ? 0.7 : 1,
            })}
        >
            <SheetText variant="strong" style={{ color: ink, textAlign: 'center' }}>
                {label}
            </SheetText>
        </Pressable>
    );
}
