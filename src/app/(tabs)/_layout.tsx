import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { t } from '../../i18n';
import type { MessageKey } from '../../i18n';
import { fonts, useTheme } from '../../theme/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; title: MessageKey; icon: IconName }[] = [
    { name: 'index', title: 'tab.today', icon: 'sunny-outline' },
    { name: 'anadir', title: 'tab.add', icon: 'add-circle-outline' },
    { name: 'lotes', title: 'tab.batches', icon: 'file-tray-stacked-outline' },
    { name: 'progreso', title: 'tab.progress', icon: 'trending-up-outline' },
    { name: 'perfil', title: 'tab.profile', icon: 'person-outline' },
];

export default function TabsLayout() {
    const { colors } = useTheme();
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.primaryText,
                tabBarInactiveTintColor: colors.textSecondary,
                tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line, height: 76 },
                tabBarLabelStyle: { fontFamily: fonts.extrabold, fontSize: 11 },
            }}
        >
            {TABS.map(({ name, title, icon }) => (
                <Tabs.Screen
                    key={name}
                    name={name}
                    options={{ title: t(title), tabBarIcon: ({ color, size }) => <Ionicons name={icon} color={color as string} size={size} /> }}
                />
            ))}
        </Tabs>
    );
}
