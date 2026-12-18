import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { t } from '../i18n';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';

/** Title of a pushed screen with a back arrow. */
export function Header({ title }: { title: string }) {
    const { colors } = useTheme();
    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginLeft: -spacing.s }}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                onPress={() => router.back()}
                style={{ width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' }}
            >
                <Ionicons name="arrow-back" size={24} color={colors.text} />
            </Pressable>
            <AppText variant="title" style={{ flex: 1 }} numberOfLines={2}>
                {title}
            </AppText>
        </View>
    );
}
