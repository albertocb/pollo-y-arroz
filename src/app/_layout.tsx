import { Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black, useFonts } from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { Appearance, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { db } from '../db/client';
import { useRunMigrations } from '../db/migrations';
import { deviceLanguage } from '../i18n';
import { seedGenericFoods } from '../repositories/foods';
import { useAppearance } from '../store/appearance';
import { useTheme } from '../theme/theme';

SplashScreen.preventAutoHideAsync();

function seed(): Error | null {
    try {
        seedGenericFoods(db, deviceLanguage());
        return null;
    } catch (e) {
        return e as Error;
    }
}

export default function RootLayout() {
    const theme = useTheme();
    const themeMode = useAppearance((s) => s.mode);
    // Native parts (keyboard, system dialogs) follow the chosen theme too.
    useEffect(() => {
        Appearance.setColorScheme(themeMode === 'system' ? 'unspecified' : themeMode);
    }, [themeMode]);
    const [fontsLoaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
    const { success, error: migrationError } = useRunMigrations();
    // The bundled foods go in once the tables exist; it is fast and safe to repeat.
    const seedError = useMemo(() => (success ? seed() : null), [success]);
    const error = migrationError ?? seedError;
    const ready = fontsLoaded && (success || !!error);

    useEffect(() => {
        if (ready) SplashScreen.hideAsync();
    }, [ready]);

    if (!ready) return null;
    // Without its tables the app cannot work: show why instead of a blank screen.
    if (error) return <Text style={{ margin: 32, color: theme.colors.overText }}>{error.message}</Text>;

    return (
        <SafeAreaProvider>
            <StatusBar style={theme.dark ? 'light' : 'dark'} />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }} />
        </SafeAreaProvider>
    );
}
