// La hoja de receta (theme.ts, `sheet`): Caveat y Atkinson Hyperlegible, ambas OFL.
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible/700Bold';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
// Cada peso se importa por su ruta: el índice del paquete arrastra al APK los 16 pesos.
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { Appearance, AppState, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DialogHost } from '../components/DialogHost';
import { db } from '../db/client';
import { useRunMigrations } from '../db/migrations';
import { deviceLanguage } from '../i18n';
import { syncReminders } from '../notifications/reminders';
import { seedGenericFoods } from '../repositories/foods';
import { readPurchases, watchPurchases } from '../sharing/buenRollo';
import { syncSharing } from '../sharing/earnBurn';
import { syncWeight } from '../sharing/weight';
import { useAppearance } from '../store/appearance';
import { useUpdates } from '../store/updates';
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
    // Native parts (keyboard, permission prompts) follow the chosen theme too.
    useEffect(() => {
        Appearance.setColorScheme(themeMode === 'system' ? 'unspecified' : themeMode);
    }, [themeMode]);
    const [fontsLoaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black, Caveat_700Bold, AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold });
    const { success, error: migrationError } = useRunMigrations();
    // The bundled foods go in once the tables exist; it is fast and safe to repeat.
    const seedError = useMemo(() => (success ? seed() : null), [success]);
    const error = migrationError ?? seedError;
    const ready = fontsLoaded && (success || !!error);

    useEffect(() => {
        if (ready) SplashScreen.hideAsync();
    }, [ready]);

    useMealReminders(ready && success && !error);
    useSharedTotals(ready && success && !error);
    useSharedWeight(ready && success && !error);
    useBuenRolloPurchases(ready && success && !error);
    useDailyUpdateCheck();

    if (!ready) return null;
    // Without its tables the app cannot work: show why instead of a blank screen.
    if (error) return <Text style={{ margin: 32, color: theme.colors.overText }}>{error.message}</Text>;

    return (
        <SafeAreaProvider>
            <StatusBar style={theme.dark ? 'light' : 'dark'} />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }} />
            <DialogHost />
        </SafeAreaProvider>
    );
}

/**
 * Keeps meal reminders in step with the log: rescheduled at start and a moment
 * after any change, so a meal confirmed or skipped loses its reminder. Tapping
 * a reminder opens that meal to go through and confirm.
 */
function useMealReminders(dbReady: boolean) {
    const response = Notifications.useLastNotificationResponse();

    useEffect(() => {
        if (!dbReady) return;
        syncReminders(db);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const subscription = addDatabaseChangeListener(() => {
            clearTimeout(timer);
            timer = setTimeout(() => syncReminders(db), 1500);
        });
        return () => {
            clearTimeout(timer);
            subscription.remove();
        };
    }, [dbReady]);

    useEffect(() => {
        if (!dbReady || !response) return;
        const { date, meal } = response.notification.request.content.data as { date?: string; meal?: string };
        Notifications.clearLastNotificationResponse();
        if (date && meal) router.push({ pathname: '/confirmar-comida', params: { date, meal } });
    }, [dbReady, response]);
}

/** Keeps what EarnBurn sees in step with the log, and with the day when the app comes back. */
function useSharedTotals(dbReady: boolean) {
    useEffect(() => {
        if (!dbReady) return;
        void syncSharing(db);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const changes = addDatabaseChangeListener(() => {
            clearTimeout(timer);
            timer = setTimeout(() => void syncSharing(db), 1500);
        });
        const state = AppState.addEventListener('change', (s) => {
            // Leaving may be the last chance: do not wait for the timer.
            clearTimeout(timer);
            if (s !== 'inactive') void syncSharing(db);
        });
        return () => {
            clearTimeout(timer);
            changes.remove();
            state.remove();
        };
    }, [dbReady]);
}

/** Brings in the weigh-ins of other apps on opening the app and on coming back to it. Those typed here go out as they are saved. */
function useSharedWeight(dbReady: boolean) {
    useEffect(() => {
        if (!dbReady) return;
        void syncWeight(db);
        const state = AppState.addEventListener('change', (s) => {
            if (s === 'active') void syncWeight(db);
        });
        return () => state.remove();
    }, [dbReady]);
}

/** Reads the last shops of Buen Rollo on opening the app, on coming back to it and when that app shares a new one. */
function useBuenRolloPurchases(dbReady: boolean) {
    useEffect(() => {
        if (!dbReady) return;
        void readPurchases();
        let stop = watchPurchases();
        const state = AppState.addEventListener('change', (s) => {
            if (s !== 'active') return;
            // It may have been installed since.
            stop ??= watchPurchases();
            void readPurchases();
        });
        return () => {
            stop?.();
            state.remove();
        };
    }, [dbReady]);
}

/**
 * Looks for a new version when the app opens or comes back to the front, at
 * most once a day and only if the user has not turned it off in Profile.
 */
function useDailyUpdateCheck() {
    useEffect(() => {
        useUpdates.getState().checkIfDue();
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') useUpdates.getState().checkIfDue();
        });
        return () => subscription.remove();
    }, []);
}
