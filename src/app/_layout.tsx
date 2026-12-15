import { Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black, useFonts } from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useRunMigrations } from '../db/migrations';
import { useTheme } from '../theme/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
    const theme = useTheme();
    const [fontsLoaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
    const { success, error } = useRunMigrations();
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
