/** The retail barcodes on food packs: EAN-13, EAN-8, UPC-A and UPC-E. */
export const FOOD_BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

/** Only the digits of what the user typed or the camera read. */
export function normalizeBarcode(raw: string): string {
    return raw.replace(/\D/g, '');
}

/**
 * Whether `code` is a well-formed EAN-8, UPC-A (12), EAN-13 or GTIN-14 with a
 * correct check digit. UPC-E (8 digits) shares EAN-8's length and is accepted
 * without the check, since its check needs expanding it first.
 */
export function isValidBarcode(code: string): boolean {
    if (!/^\d+$/.test(code)) return false;
    if (![8, 12, 13, 14].includes(code.length)) return false;
    const digits = code.split('').map(Number);
    const check = digits.pop()!;
    // From the right, weights alternate 3, 1, 3… starting next to the check digit.
    const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
    const ok = (10 - (sum % 10)) % 10 === check;
    return ok || (code.length === 8 && code.startsWith('0'));
}

/**
 * Codes a chain numbers by itself (GS1 restricted circulation numbers):
 * 8 digits starting with 0 or 2, such as Aldi's and Lidl's own brands in the
 * United Kingdom, and in-store codes (13 digits starting with 2, 12 with 2 or
 * 4). Unlike a normal EAN-13 they are not unique in the world: the same digits
 * can be another product in another country or chain. A UPC-E also has 8
 * digits starting with 0, so this errs on the side of caution.
 */
export function isRestrictedCode(code: string): boolean {
    if (code.length === 8) return code[0] === '0' || code[0] === '2';
    if (code.length === 13) return code[0] === '2';
    if (code.length === 12) return code[0] === '2' || code[0] === '4';
    return false;
}
