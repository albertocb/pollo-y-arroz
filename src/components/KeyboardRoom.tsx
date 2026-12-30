import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, View } from 'react-native';

/**
 * Leaves room for the keyboard, also when it was already open on arriving:
 * KeyboardAvoidingView only hears it open, so what is at the bottom of a
 * screen reached from a text field would stay behind it.
 */
export function KeyboardRoom({ children }: { children: ReactNode }) {
    const [top, setTop] = useState<number | null>(() => Keyboard.metrics()?.screenY ?? null);
    const [bottom, setBottom] = useState(0);
    useEffect(() => {
        const shown = Keyboard.addListener('keyboardDidShow', (e) => setTop(e.endCoordinates.screenY));
        const hidden = Keyboard.addListener('keyboardDidHide', () => setTop(null));
        return () => {
            shown.remove();
            hidden.remove();
        };
    }, []);
    return (
        <View
            onLayout={({ nativeEvent: { layout } }) => setBottom(layout.y + layout.height)}
            style={{ flex: 1, paddingBottom: top == null ? 0 : Math.max(bottom - top, 0) }}
        >
            {children}
        </View>
    );
}
