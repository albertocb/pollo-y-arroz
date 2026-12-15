/** A number typed on a Spanish or English keyboard: "1,5" and "1.5" both read 1.5. Null if it is not one. */
export function parseDecimal(text: string): number | null {
    const clean = text.trim().replace(',', '.');
    if (!/^(\d+(\.\d*)?|\.\d+)$/.test(clean)) return null;
    return Number(clean);
}

/** Spanish style, without depending on the phone's Intl data: 2.100 and 72,4. */
export function formatNumber(n: number, decimals = 0): string {
    const fixed = Math.abs(n).toFixed(decimals);
    const [int, frac] = fixed.split('.');
    const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const sign = n < 0 && Number(fixed) !== 0 ? '−' : '';
    return sign + grouped + (frac ? `,${frac}` : '');
}
