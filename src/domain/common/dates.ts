/** Calendar days as YYYY-MM-DD in the phone's time zone. */

const pad = (n: number) => String(n).padStart(2, '0');

export function localDate(d: Date = new Date()): string {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(date: string, days: number): string {
    const [y, m, d] = date.split('-').map(Number);
    return localDate(new Date(y, m - 1, d + days));
}

/** A real calendar date written as YYYY-MM-DD. */
export function isValidDate(date: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const [y, m, d] = date.split('-').map(Number);
    return localDate(new Date(y, m - 1, d)) === date;
}
