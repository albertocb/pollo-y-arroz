import { Text, View, type TextProps } from 'react-native';
import { sheet } from '../../theme/theme';

/** Text of the recipe sheet, handwritten for titles and very legible for the rest. */
export function SheetText({ variant = 'body', style, ...rest }: TextProps & { variant?: keyof typeof sheet.text }) {
    return <Text style={[sheet.text[variant], style]} {...rest} />;
}

/** The name of a stage gone over with a marker: one colour per stage, the same wherever it shows. */
export function StageTitle({ name, index }: { name: string; index: number }) {
    return (
        <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, marginLeft: -8 }}>
            <View
                style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: '24%',
                    bottom: '8%',
                    backgroundColor: sheet.markers[index % sheet.markers.length],
                    borderTopLeftRadius: 3,
                    borderTopRightRadius: 9,
                    borderBottomRightRadius: 4,
                    borderBottomLeftRadius: 8,
                    transform: [{ rotate: '-0.6deg' }],
                }}
            />
            <SheetText variant="stage" accessibilityRole="header">
                {name}
            </SheetText>
        </View>
    );
}
