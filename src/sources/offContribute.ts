/**
 * Adding to Open Food Facts what it lacks: a product it does not know, or the
 * values missing from one it does. Only what the user copied from the pack is
 * sent, only when the user presses Send, and never over what somebody else
 * wrote. It is signed with the user's own Open Food Facts account: this
 * repository is public, so a shared password for the app would be too.
 *
 * API: https://openfoodfacts.github.io/openfoodfacts-server/api
 */

import { isRestrictedCode } from '../domain/nutrition/barcode';
import { lookupBarcode, maybeOtherProduct, OFF_SERVER, OFF_USER_AGENT, SHOPPING_COUNTRY, type OffProduct } from './openFoodFacts';

/** Values from the label; one that is null was not typed by the user and is not sent. */
export type LabelValues = { kcal: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null };
export const LABEL_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fiber'] as const satisfies readonly (keyof LabelValues)[];

/** OFF's name and unit for each value. */
const NUTRIENTS: Record<keyof LabelValues, { id: string; unit: string }> = {
    kcal: { id: 'energy-kcal', unit: 'kcal' },
    protein: { id: 'proteins', unit: 'g' },
    carbs: { id: 'carbohydrates', unit: 'g' },
    fat: { id: 'fat', unit: 'g' },
    fiber: { id: 'fiber', unit: 'g' },
};

/** Language printed on the pack, which is the one of its name and its label. */
export type PackLanguage = 'en' | 'es';
/** Drinks print their values per 100 ml. */
export type LabelPer = '100g' | '100ml';
export type PackContents = { amount: number; unit: 'g' | 'ml' };

export type Contribution = {
    barcode: string;
    name: string;
    brand: string;
    /** Contents printed on the pack; null when the user did not give them. */
    pack: PackContents | null;
    language: PackLanguage;
    per: LabelPer;
    values: LabelValues;
};

export type OffAccount = {
    /** The username, not the email: OFF asks for it. */
    user: string;
    password: string;
    /** A random id of this phone, so OFF can tell one user of the app from another. */
    appUuid: string;
};

/**
 * Whether the user can add this code to OFF. Not the codes a shop prints on
 * what it weighs, which carry the price or weight of one tray, nor a
 * chain-internal code that OFF has for another country's product.
 */
export function canContribute(code: string, current: OffProduct | null): boolean {
    if (isRestrictedCode(code) && code.length !== 8) return false;
    return !current || !maybeOtherProduct(current);
}

/** The values the user typed that OFF does not have yet. */
export function missingValues(values: LabelValues, current: OffProduct | null): (keyof LabelValues)[] {
    return LABEL_KEYS.filter((k) => values[k] != null && (!current || current[k] == null));
}

/** The product's fields to write, only those OFF lacks. Empty when there is nothing to add. */
export function productFields(c: Contribution, current: OffProduct | null): Record<string, string> {
    const fields: Record<string, string> = {};
    const name = c.name.trim();
    const brand = c.brand.trim();
    if (name && !current?.name) fields[`product_name_${c.language}`] = name;
    // `add_` appends: without it OFF replaces what is there.
    if (brand && !current?.brand) fields.add_brands = brand;
    if (!current) {
        fields.lang = c.language;
        fields.add_countries = SHOPPING_COUNTRY;
        if (c.pack) fields.quantity = `${c.pack.amount} ${c.pack.unit}`;
    }
    const missing = missingValues(c.values, current);
    if (missing.length) fields.nutrition_data_per = c.per;
    for (const key of missing) {
        const { id, unit } = NUTRIENTS[key];
        fields[`nutriment_${id}`] = String(c.values[key]);
        fields[`nutriment_${id}_unit`] = unit;
    }
    return fields;
}

export type PhotoKind = 'front' | 'nutrition';
export type Photo = { kind: PhotoKind; file: Blob };

export type SendResult =
    /** Everything was saved. */
    | { kind: 'sent' }
    /** OFF already had all of it. */
    | { kind: 'nothing_new' }
    /** The values were saved, but these photos were not. */
    | { kind: 'photos_failed'; failed: PhotoKind[] }
    | { kind: 'bad_login' }
    /** OFF has this code for a product of another country. */
    | { kind: 'other_product' }
    | { kind: 'rejected' }
    | { kind: 'offline' };

type Answer = { kind: 'ok'; body: Record<string, unknown> } | { kind: 'bad_login' } | { kind: 'rejected' } | { kind: 'offline' };

async function post(path: string, body: string | FormData, fetchImpl: typeof fetch, timeoutMs: number): Promise<Answer> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const headers: Record<string, string> = { ...OFF_SERVER.headers, 'User-Agent': OFF_USER_AGENT, Accept: 'application/json' };
        if (typeof body === 'string') headers['Content-Type'] = 'application/x-www-form-urlencoded';
        const response = await fetchImpl(`${OFF_SERVER.url}${path}`, { method: 'POST', headers, body, credentials: 'omit', signal: controller.signal });
        // A wrong username or password gets an HTML page with 403.
        if (response.status === 401 || response.status === 403) return { kind: 'bad_login' };
        if (response.status === 429 || response.status >= 500) return { kind: 'offline' };
        if (!response.ok) return { kind: 'rejected' };
        const answer: unknown = await response.json().catch(() => null);
        return answer && typeof answer === 'object' ? { kind: 'ok', body: answer as Record<string, unknown> } : { kind: 'rejected' };
    } catch {
        return { kind: 'offline' };
    } finally {
        clearTimeout(timer);
    }
}

function signature(account: OffAccount, appVersion: string | null): Record<string, string> {
    return { user_id: account.user, password: account.password, app_name: 'Pollo y Arroz', app_version: appVersion ?? '0', app_uuid: account.appUuid };
}

async function sendPhoto(code: string, photo: Photo, language: PackLanguage, signed: Record<string, string>, fetchImpl: typeof fetch): Promise<'ok' | 'bad_login' | 'failed'> {
    const field = `${photo.kind}_${language}`;
    const form = new FormData();
    for (const [key, value] of Object.entries({ ...signed, code, imagefield: field })) form.append(key, value);
    form.append(`imgupload_${field}`, photo.file, `${field}.jpg`);
    const answer = await post('/cgi/product_image_upload.pl', form, fetchImpl, 60_000);
    if (answer.kind === 'bad_login') return 'bad_login';
    if (answer.kind !== 'ok') return 'failed';
    // A photo that got there on an earlier try, whose answer was lost, counts as sent.
    return answer.body.status === 'status ok' || /already/.test(String(answer.body.debug ?? '')) ? 'ok' : 'failed';
}

/**
 * Sends the contribution. OFF is asked again first, so what somebody added in
 * the meantime is kept; a retry sends only what is still missing.
 */
export async function sendContribution(c: Contribution, photos: Photo[], account: OffAccount, appVersion: string | null, fetchImpl: typeof fetch = fetch): Promise<SendResult> {
    const lookup = await lookupBarcode(c.barcode, fetchImpl);
    if (lookup.kind === 'offline') return { kind: 'offline' };
    const current = lookup.kind === 'found' ? lookup.product : null;
    if (!canContribute(c.barcode, current)) return { kind: 'other_product' };

    const signed = signature(account, appVersion);
    const fields = productFields(c, current);
    const hasFields = Object.keys(fields).length > 0;
    if (!hasFields && !photos.length) return { kind: 'nothing_new' };
    if (hasFields) {
        const body = Object.entries({ ...signed, code: c.barcode, lc: c.language, ...fields })
            .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
            .join('&');
        const answer = await post('/cgi/product_jqm2.pl', body, fetchImpl, 20_000);
        if (answer.kind !== 'ok') return answer;
        if (Number(answer.body.status) !== 1) return { kind: 'rejected' };
    }
    const failed: PhotoKind[] = [];
    for (const photo of photos) {
        const result = await sendPhoto(c.barcode, photo, c.language, signed, fetchImpl);
        if (result === 'bad_login') return { kind: 'bad_login' };
        if (result === 'failed') failed.push(photo.kind);
    }
    return failed.length ? { kind: 'photos_failed', failed } : { kind: 'sent' };
}
