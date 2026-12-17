import Storage from 'expo-sqlite/kv-store';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { localDate } from '../domain/common/dates';
import { REMINDER_DAYS, reminderPlan } from '../domain/patterns/patterns';
import { t } from '../i18n';
import { reminderInputs } from '../repositories/patterns';
import type { Db } from '../repositories/types';

const CHANNEL = 'meal-reminders';
const ENABLED_KEY = 'reminders.enabled';

/** Reminders are off until the user turns them on (and allows notifications). */
export function remindersEnabled(): boolean {
    return Storage.getItemSync(ENABLED_KEY) === '1';
}

Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Asks for permission when turning reminders on; returns whether they are on. */
export async function setRemindersEnabled(db: Db, enabled: boolean): Promise<boolean> {
    if (enabled) {
        const current = await Notifications.getPermissionsAsync();
        const granted = current.granted || (current.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
        if (!granted) enabled = false;
    }
    Storage.setItemSync(ENABLED_KEY, enabled ? '1' : '0');
    await syncReminders(db);
    return enabled;
}

let running: Promise<void> = Promise.resolve();

/**
 * Schedules a reminder for each slot of the coming days that is still empty,
 * replacing the ones scheduled before. Local notifications cannot check the
 * log when they fire, so this runs again whenever the log changes: a meal
 * confirmed or skipped takes its reminder away.
 */
export function syncReminders(db: Db): Promise<void> {
    running = running.then(() => sync(db)).catch(() => undefined);
    return running;
}

async function sync(db: Db): Promise<void> {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!remindersEnabled()) return;
    if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL, { name: t('reminders.channel'), importance: AndroidImportance.DEFAULT });
    }
    const today = localDate();
    const plan = reminderPlan({ now: new Date(), today, ...reminderInputs(db, today, REMINDER_DAYS) });
    for (const r of plan) {
        const meal = r.label ?? t(`meal.${r.meal}`);
        await Notifications.scheduleNotificationAsync({
            content: { title: t('reminders.title', { meal }), body: t('reminders.body'), data: { date: r.date, meal: r.meal } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
        });
    }
}
