/** Calendar days as YYYY-MM-DD in the phone's time zone. */

const pad = (n: number) => String(n).padStart(2, '0');

export function localDate(d: Date = new Date()): string {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** HH:MM on the phone's clock. */
export function localTime(d: Date = new Date()): string {
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

/** Formats digits as they are typed on a number pad: "19950321" reads "1995-03-21". */
export function typeDate(text: string): string {
    const digits = text.replace(/\D/g, '').slice(0, 8);
    return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join('-');
}
