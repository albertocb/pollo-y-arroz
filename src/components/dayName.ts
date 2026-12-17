import { localDate } from '../domain/common/dates';
import { t } from '../i18n';

/** "hoy", or the weekday and day of the month in the phone's language. */
export function dayName(date: string): string {
    if (date === localDate()) return t('tab.today').toLowerCase();
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric' });
}
