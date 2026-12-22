import { localDate, localTime } from '../domain/common/dates';
import { deviceLanguage, t } from '../i18n';

/** "hoy", or the weekday and day of the month in the phone's language. */
export function dayName(date: string): string {
    if (date === localDate()) return t('tab.today').toLowerCase();
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric' });
}

/** A moment as "22 de diciembre de 2026, 19:10", from an ISO date-time. */
export function dateTimeLabel(iso: string): string {
    const d = new Date(iso);
    return `${d.toLocaleDateString(deviceLanguage(), { day: 'numeric', month: 'long', year: 'numeric' })}, ${localTime(d)}`;
}
