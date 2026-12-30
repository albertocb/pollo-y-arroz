import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { sheet } from '../../theme/theme';

const { gridSize } = sheet;

/** Squared notebook paper as long as what is written on it, with its red margin line. */
export function Paper({ children }: { children: ReactNode }) {
    const [size, setSize] = useState({ width: 0, height: 0 });
    const lines = (length: number) => Array.from({ length: Math.floor(length / gridSize) }, (_, n) => (n + 1) * gridSize);
    return (
        <View
            onLayout={(e) => {
                const { width, height } = e.nativeEvent.layout;
                setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
            }}
            style={{ flexGrow: 1, backgroundColor: sheet.background, paddingLeft: sheet.left, paddingRight: sheet.right }}
        >
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
                {lines(size.height).map((top) => (
                    <View key={`h${top}`} style={{ position: 'absolute', left: 0, right: 0, top, height: 1, backgroundColor: sheet.grid }} />
                ))}
                {lines(size.width).map((left) => (
                    <View key={`v${left}`} style={{ position: 'absolute', top: 0, bottom: 0, left, width: 1, backgroundColor: sheet.grid }} />
                ))}
                <View style={{ position: 'absolute', top: 0, bottom: 0, left: sheet.marginLine, width: 2, backgroundColor: sheet.margin }} />
            </View>
            {children}
        </View>
    );
}
