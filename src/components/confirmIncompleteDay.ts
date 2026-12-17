import { Alert } from 'react-native';
import { db } from '../db/client';
import { t } from '../i18n';
import { setDayIncomplete } from '../repositories/incompleteDays';

/** Asks once, then marks the day as incomplete or counts it again. */
export function confirmIncompleteDay(date: string, label: string, marked: boolean): void {
    Alert.alert(t(marked ? 'day.unmarkTitle' : 'day.markTitle', { date: label }), t(marked ? 'day.unmarkBody' : 'day.markBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t(marked ? 'day.unmarkConfirm' : 'day.markConfirm'), onPress: () => setDayIncomplete(db, date, !marked) },
    ]);
}
