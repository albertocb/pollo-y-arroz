/** The retail barcodes on food packs: EAN-13, EAN-8, UPC-A and UPC-E. */
export const FOOD_BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

/** Only the digits of what the user typed or the camera read. */
export function normalizeBarcode(raw: string): string {
    return raw.replace(/\D/g, '');
}

/** The GS1 check digit for `body` (the digits before it). */
function checkDigit(body: string): number {
    // From the right, weights alternate 3, 1, 3… starting next to the check digit.
    const sum = body.split('').map(Number).reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - (sum % 10)) % 10;
}

/**
 * A UPC-E (8 digits: number system 0 or 1, six digits and the check) written
 * out as the UPC-A it stands for, or null if it cannot be one.
 */
export function upcEToUpcA(code: string): string | null {
    if (!/^[01]\d{7}$/.test(code)) return null;
    const [d1, d2, d3, d4, d5, d6] = code.slice(1, 7);
    let middle: string;
    if (d6 <= '2') middle = `${d1}${d2}${d6}0000${d3}${d4}${d5}`;
    else if (d6 === '3') middle = `${d1}${d2}${d3}00000${d4}${d5}`;
    else if (d6 === '4') middle = `${d1}${d2}${d3}${d4}00000${d5}`;
    else middle = `${d1}${d2}${d3}${d4}${d5}0000${d6}`;
    return `${code[0]}${middle}${code[7]}`;
}

/**
 * Whether `code` is a well-formed EAN-8, UPC-E, UPC-A (12), EAN-13 or GTIN-14
 * with a correct check digit. A UPC-E's check is the one of its UPC-A.
 */
export function isValidBarcode(code: string): boolean {
    if (!/^\d+$/.test(code)) return false;
    if (![8, 12, 13, 14].includes(code.length)) return false;
    if (checkDigit(code.slice(0, -1)) === Number(code[code.length - 1])) return true;
    const upcA = code.length === 8 ? upcEToUpcA(code) : null;
    return upcA !== null && checkDigit(upcA.slice(0, -1)) === Number(upcA[11]);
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
