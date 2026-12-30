import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';

/** A box to tick with its text, and what it carries below it. */
export function Check({ label, detail, checked, onToggle }: { label: string; detail?: string | null; checked: boolean; onToggle: () => void }) {
    const { colors } = useTheme();
    return (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={onToggle} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s, minHeight: TOUCH_TARGET }}>
            <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? colors.primaryText : colors.textSecondary} />
            <View style={{ flex: 1 }}>
                <AppText>{label}</AppText>
                {detail ? (
                    <AppText variant="caption" secondary>
                        {detail}
                    </AppText>
                ) : null}
            </View>
        </Pressable>
    );
}
