import { db } from '../db/client';
import { t } from '../i18n';
import { setDayIncomplete } from '../repositories/incompleteDays';
import { showDialog } from '../store/dialog';

/** Asks once, then marks the day as incomplete or counts it again. A null label means today. */
export function confirmIncompleteDay(date: string, label: string | null, marked: boolean): void {
    const title = label == null ? t(marked ? 'day.unmarkTitleToday' : 'day.markTitleToday') : t(marked ? 'day.unmarkTitle' : 'day.markTitle', { date: label });
    showDialog(title, t(marked ? 'day.unmarkBody' : 'day.markBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t(marked ? 'day.unmarkConfirm' : 'day.markConfirm'), onPress: () => setDayIncomplete(db, date, !marked) },
    ]);
}
