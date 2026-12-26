/**
 * Open Food Facts: a free, crowd-sourced database of packaged food
 * (https://world.openfoodfacts.org). Its data is under the Open Database
 * Licence (ODbL): the app shows where the values come from, keeps only the
 * products the user scans, and never bundles or closes its database.
 *
 * Looking a product up sends only its barcode, when the user scans or types
 * it. Adding what is missing is in offContribute.ts.
 */

import type { Allergen } from '../domain/allergens/allergens';
import { normalizeForSearch } from '../domain/common/text';
import { isRestrictedCode } from '../domain/nutrition/barcode';
import { ICE_CREAM } from '../domain/nutrition/liquid';

export const OFF_SOURCE = 'Open Food Facts';

/** OFF asks every app to name itself, so a broken client can be contacted. */
export const OFF_USER_AGENT = 'PolloYArroz/0.2 (Android; https://github.com/albertocb/pollo-y-arroz)';

/**
 * OFF's server. A test build made with EXPO_PUBLIC_OFF_STAGING=1 uses its
 * staging one (with its public off/off login), so trials never reach the real database.
 */
export const OFF_STAGING = process.env.EXPO_PUBLIC_OFF_STAGING === '1';
export const OFF_SERVER: { url: string; headers: Record<string, string> } = OFF_STAGING
    ? { url: 'https://world.openfoodfacts.net', headers: { Authorization: 'Basic b2ZmOm9mZg==' } }
    : { url: 'https://world.openfoodfacts.org', headers: {} };

// `quantity` must be asked for too: without it OFF leaves out `product_quantity`.
const FIELDS = 'code,product_name,product_name_es,product_name_en,generic_name_es,brands,countries_tags,nutriments,nutrition_data_per,quantity,product_quantity,product_quantity_unit,allergens_tags,traces_tags,categories_tags';

/**
 * Country the scanner assumes for products: the United Kingdom. Chain-internal codes
 * (see isRestrictedCode) found only for other countries get a warning.
 */
export const SHOPPING_COUNTRY = 'en:united-kingdom';

/** Where a free account is created. */
export const OFF_SIGN_UP_URL = `${OFF_SERVER.url}/cgi/user.pl`;

/** The public page of a product OFF has. */
export function productPageUrl(code: string): string {
    return `${OFF_SERVER.url}/product/${encodeURIComponent(code)}`;
}

export function productUrl(code: string): string {
    return `${OFF_SERVER.url}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`;
}

/** What a scanned product gives: name, brand and nutrients per 100 g (or 100 ml, see `per`), each missing value as null. */
export type OffProduct = {
    barcode: string;
    name: string;
    brand: string | null;
    kcal: number | null;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
    fiber: number | null;
    /** Countries OFF says it is sold in, as OFF tags ("en:united-kingdom"); empty when unknown. */
    countries: string[];
    /** Net weight of the pack in grams, when OFF has it in g or kg. */
    packGrams: number | null;
    /** Contents of the pack in ml, when OFF has it by volume. */
    packMl: number | null;
    /** What the values are for. OFF keeps a drink's "per 100 ml" in the same fields, so it is a best guess to check against the label. */
    per: '100g' | '100ml';
    /** Only what OFF says it has or may have. What is not here is unknown, not absent: volunteers fill it in. */
    allergens: { contains: Allergen[]; mayContain: Allergen[] };
};

/** OFF's tags of the 14 (its taxonomy also has others, such as kiwi, and "none", which is not believed). */
const ALLERGEN_TAGS: Record<string, Allergen> = {
    'en:gluten': 'gluten',
    'en:crustaceans': 'crustaceans',
    'en:eggs': 'eggs',
    'en:fish': 'fish',
    'en:red-caviar': 'fish',
    'en:peanuts': 'peanuts',
    'en:soybeans': 'soybeans',
    'en:milk': 'milk',
    'en:nuts': 'nuts',
    'en:celery': 'celery',
    'en:mustard': 'mustard',
    'en:sesame-seeds': 'sesame',
    'en:sulphur-dioxide-and-sulphites': 'sulphites',
    'en:lupin': 'lupin',
    'en:molluscs': 'molluscs',
};

function allergenTags(value: unknown): Allergen[] {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.flatMap((tag) => (typeof tag === 'string' && Object.hasOwn(ALLERGEN_TAGS, tag) ? [ALLERGEN_TAGS[tag]] : [])))];
}

/**
 * OFF's categories whose foods have the allergen by nature. Its allergen list
 * comes from the ingredients, which volunteers often leave out: many plain
 * milks have none. Only categories that leave no doubt: "nuts" also has
 * chestnuts, and breads may be gluten free.
 */
const ALLERGEN_CATEGORIES: Record<string, Allergen> = {
    'en:dairies': 'milk',
    'en:milks': 'milk',
    'en:cheeses': 'milk',
    'en:yogurts': 'milk',
    'en:butters': 'milk',
    'en:eggs': 'eggs',
    'en:fishes': 'fish',
    'en:fishes-and-their-products': 'fish',
    'en:crustaceans': 'crustaceans',
    'en:mollusc': 'molluscs',
    'en:peanuts': 'peanuts',
    'en:peanut-butters': 'peanuts',
    'en:almonds': 'nuts',
    'en:hazelnuts': 'nuts',
    'en:walnuts': 'nuts',
    'en:cashew-nuts': 'nuts',
    'en:pecan-nuts': 'nuts',
    'en:pistachios': 'nuts',
    'en:brazil-nuts': 'nuts',
    'en:macadamia-nuts': 'nuts',
    'en:mixed-nuts': 'nuts',
    'en:wheats': 'gluten',
    'en:wheat-flours': 'gluten',
    'en:wheat-breads': 'gluten',
    'en:tofu': 'soybeans',
    'en:soy-based-drinks': 'soybeans',
    'en:mustards': 'mustard',
    'en:tahini': 'sesame',
    'en:sesame': 'sesame',
    'en:celery': 'celery',
};

/** Vegan versions are sometimes filed under what they imitate: then the category proves nothing of animal origin. */
const IMITATIONS = ['en:dairy-substitutes', 'en:milk-substitutes', 'en:egg-substitutes', 'en:vegan-products'];
const ANIMAL: readonly Allergen[] = ['milk', 'eggs', 'fish', 'crustaceans', 'molluscs'];

function allergensByCategory(value: unknown): Allergen[] {
    if (!Array.isArray(value)) return [];
    const imitation = IMITATIONS.some((tag) => value.includes(tag));
    return value.flatMap((tag) => (typeof tag === 'string' && Object.hasOwn(ALLERGEN_CATEGORIES, tag) ? [ALLERGEN_CATEGORIES[tag]] : [])).filter((a) => !(imitation && ANIMAL.includes(a)));
}

const KJ_PER_KCAL = 4.184;

function number(value: unknown): number | null {
    const n = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
    return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
}

function text(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/**
 * The pack's net weight in grams, from OFF's `product_quantity` (a number
 * in the unit of `product_quantity_unit`, grams when it is missing).
 */
export function packGrams(quantity: unknown, unit: unknown): number | null {
    const n = number(quantity);
    if (n == null || n === 0) return null;
    const u = typeof unit === 'string' ? unit.trim().toLowerCase() : 'g';
    if (u === 'g' || u === '') return Math.round(n);
    if (u === 'kg') return Math.round(n * 1000);
    return null;
}

/** The pack's contents in ml, when OFF has them by volume. */
export function packVolume(quantity: unknown, unit: unknown): number | null {
    const n = number(quantity);
    const ml = typeof unit === 'string' ? { ml: 1, cl: 10, l: 1000 }[unit.trim().toLowerCase()] : undefined;
    return n && ml ? Math.round(n * ml) : null;
}

/** What is sold by volume is labelled per 100 ml, except ice cream, usually per 100 g. */
function valuesPer(declared: unknown, name: string, soldInMl: boolean): '100g' | '100ml' {
    return declared === '100ml' || (soldInMl && !ICE_CREAM.test(normalizeForSearch(name))) ? '100ml' : '100g';
}

/**
 * Reads OFF's answer for one barcode. Returns null when OFF does not know
 * the product. Values are per 100 g or ml as sold; energy in kJ only is converted.
 */
export function parseProduct(code: string, body: unknown): OffProduct | null {
    if (!body || typeof body !== 'object') return null;
    const { status, product } = body as { status?: unknown; product?: Record<string, unknown> };
    if (status !== 1 || !product || typeof product !== 'object') return null;
    const n = (product.nutriments ?? {}) as Record<string, unknown>;
    // OFF keeps `energy_100g` in kJ whatever unit the label used.
    const kj = number(n['energy-kj_100g']) ?? number(n['energy_100g']);
    const kcal = number(n['energy-kcal_100g']) ?? (kj != null ? Math.round(kj / KJ_PER_KCAL) : null);
    const brand = text(product.brands)?.split(',')[0].trim() ?? null;
    const name = text(product.product_name_es) ?? text(product.product_name_en) ?? text(product.product_name) ?? text(product.generic_name_es) ?? '';
    const countries = Array.isArray(product.countries_tags) ? product.countries_tags.filter((c): c is string => typeof c === 'string') : [];
    const packMl = packVolume(product.product_quantity, product.product_quantity_unit);
    return {
        barcode: code,
        name,
        brand,
        kcal,
        protein: number(n['proteins_100g']),
        carbs: number(n['carbohydrates_100g']),
        fat: number(n['fat_100g']),
        fiber: number(n['fiber_100g']),
        countries,
        packGrams: packGrams(product.product_quantity, product.product_quantity_unit),
        packMl,
        per: valuesPer(product.nutrition_data_per, name, packMl != null),
        allergens: { contains: [...new Set([...allergenTags(product.allergens_tags), ...allergensByCategory(product.categories_tags)])], mayContain: allergenTags(product.traces_tags) },
    };
}

/** True when OFF has the four values the app needs; otherwise the user fills the gaps from the label. */
export function isComplete(p: OffProduct): boolean {
    return !!p.name && p.kcal != null && p.protein != null && p.carbs != null && p.fat != null;
}

/**
 * True when a product found under a chain-internal code is listed only for
 * other countries: the same digits may be a different product here.
 */
export function maybeOtherProduct(p: OffProduct, country = SHOPPING_COUNTRY): boolean {
    return isRestrictedCode(p.barcode) && p.countries.length > 0 && !p.countries.includes(country);
}

/** What the screen says about a product OFF found: complete or not, and whether it may be another product. */
export function scanNotice(p: OffProduct, t: (key: 'scan.found' | 'scan.incomplete' | 'scan.otherCountry') => string): string {
    const notice = isComplete(p) ? t('scan.found') : t('scan.incomplete');
    return maybeOtherProduct(p) ? `${notice}\n\n${t('scan.otherCountry')}` : notice;
}

export type Lookup = { kind: 'found'; product: OffProduct } | { kind: 'not_found' } | { kind: 'offline' };

/** Asks OFF for one barcode. Network trouble is `offline`, so the user can still type the label. */
export async function lookupBarcode(code: string, fetchImpl: typeof fetch = fetch, timeoutMs = 8000): Promise<Lookup> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetchImpl(productUrl(code), { headers: { ...OFF_SERVER.headers, 'User-Agent': OFF_USER_AGENT, Accept: 'application/json' }, signal: controller.signal });
        if (response.status === 404) return { kind: 'not_found' };
        if (!response.ok) return { kind: 'offline' };
        const product = parseProduct(code, await response.json());
        return product ? { kind: 'found', product } : { kind: 'not_found' };
    } catch {
        return { kind: 'offline' };
    } finally {
        clearTimeout(timer);
    }
}
