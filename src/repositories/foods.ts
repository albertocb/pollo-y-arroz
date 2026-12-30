import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { foods, logEntries } from '../db/schema';
import { scale } from '../domain/nutrition/batch';
import { matchesQuery, normalizeForSearch } from '../domain/common/text';
import { matchesForNames, prepareName } from '../domain/nutrition/foodMatch';
import type { Language } from '../i18n';
import { GENERIC_FOODS, SOURCE_NAMES, type FoodState } from '../sources/genericFoods';
import type { Suggestion } from '../sources/cofid';
import { saveProductAllergens } from './allergens';
import type { Db } from './types';

export type Food = typeof foods.$inferSelect;
export type NewFood = { name: string; state: FoodState; kcal: number; protein: number; carbs: number; fat: number; /** null or left out: the label gave no fibre ("no data", not 0). */ fiber?: number | null; barcode?: string | null; brand?: string | null; source?: string; /** Net weight of the pack in grams; null or left out: unknown. */ packGrams?: number | null; /** g/ml when it is measured by volume; its values here are per 100 g all the same. */ density?: number | null };

export const USER_SOURCE = 'user';

/**
 * Adds the bundled generic foods, or refreshes their names and values, in the
 * phone's language. Safe to run on every start.
 */
export function seedGenericFoods(db: Db, language: Language): void {
    db.transaction((tx) => {
        for (const g of GENERIC_FOODS) {
            const values = { name: g.name[language], state: g.state, kcal: g.kcal, protein: g.protein, carbs: g.carbs, fat: g.fat, fiber: g.fiber, fiberKnown: true, source: SOURCE_NAMES[g.source] };
            tx.insert(foods)
                .values({ ...values, genericKey: g.key })
                .onConflictDoUpdate({ target: foods.genericKey, set: values })
                .run();
        }
    });
}

export function createFood(db: Db, food: NewFood): number {
    const name = food.name.trim();
    if (!name) throw new RangeError('a food needs a name');
    for (const n of [food.kcal, food.protein, food.carbs, food.fat, food.fiber ?? 0]) if (!(n >= 0)) throw new RangeError('nutrients must be zero or more');
    if (food.protein + food.carbs + food.fat > 100 + 1e-6) throw new RangeError('more than 100 g of macros in 100 g');
    if (food.packGrams != null && !(food.packGrams > 0)) throw new RangeError('a pack weighs more than 0 g');
    if (food.density != null && !(food.density > 0)) throw new RangeError('density must be more than 0');
    const values = { ...food, name, fiber: food.fiber ?? 0, fiberKnown: food.fiber != null, source: food.source ?? USER_SOURCE, barcode: food.barcode || null, brand: food.brand?.trim() || null, packGrams: food.packGrams ?? null, density: food.density ?? null };
    // Scanning a known barcode again corrects that food instead of adding a second one; an unknown pack weight keeps the one saved.
    const row = db
        .insert(foods)
        .values(values)
        .onConflictDoUpdate({ target: foods.barcode, set: { ...values, barcode: undefined, packGrams: values.packGrams ?? undefined } })
        .returning({ id: foods.id })
        .get();
    return row.id;
}

/**
 * A food of the tables (CoFID, USDA) picked for something the user calls
 * `name`: the bundled one if it is there, or a new one with that name. What it
 * contains is kept, so its allergens still warn.
 */
export function foodFromTable(db: Db, name: string, s: Suggestion): number {
    const bundled = s.genericKey ? getGenericFood(db, s.genericKey) : undefined;
    if (bundled) return bundled.id;
    return db.transaction((tx) => {
        const id = createFood(tx, { name, state: s.state, kcal: s.kcal, protein: s.protein, carbs: s.carbs, fat: s.fat, fiber: s.fiber, source: SOURCE_NAMES[s.source] });
        saveProductAllergens(tx, id, null, s.allergens);
        return id;
    });
}

/**
 * Fills in the fibre of a food that had none. Entries of that food already
 * logged without it get it too: the rest of what was logged stays as it was.
 */
export function setFoodFiber(db: Db, foodId: number, fiber: number): void {
    if (!(fiber >= 0)) throw new RangeError('fibre must be zero or more');
    db.transaction((tx) => {
        tx.update(foods).set({ fiber, fiberKnown: true }).where(eq(foods.id, foodId)).run();
        const entries = tx
            .select({ id: logEntries.id, grams: logEntries.grams })
            .from(logEntries)
            .where(and(eq(logEntries.foodId, foodId), eq(logEntries.fiberPartial, true)))
            .all();
        for (const e of entries) {
            const n = scale({ kcal: 0, protein: 0, carbs: 0, fat: 0, fiber }, e.grams);
            tx.update(logEntries).set({ fiber: n.fiber, fiberPartial: false }).where(eq(logEntries.id, e.id)).run();
        }
    });
}

/** Remembers how much a pack of this food weighs, so the next quick batch starts from it. */
export function setFoodPackGrams(db: Db, foodId: number, grams: number): void {
    if (!(grams > 0)) throw new RangeError('a pack weighs more than 0 g');
    db.update(foods).set({ packGrams: grams }).where(eq(foods.id, foodId)).run();
}

/** The food saved for a barcode, if it was scanned before. */
export function findFoodByBarcode(db: Db, barcode: string): Food | undefined {
    return db.select().from(foods).where(eq(foods.barcode, barcode)).get();
}

export function getFood(db: Db, id: number): Food | undefined {
    return db.select().from(foods).where(eq(foods.id, id)).get();
}

/** A bundled generic food by its stable key ("olive_oil"). */
export function getGenericFood(db: Db, key: string): Food | undefined {
    return db.select().from(foods).where(eq(foods.genericKey, key)).get();
}

/** Foods whose name (or brand) has every word of the query, accents and case ignored; the user's own and scanned ones first. */
export function searchFoods(db: Db, query: string, limit = 40): Food[] {
    const all = db.select().from(foods).all();
    return all
        .filter((f) => matchesQuery(f.brand ? `${f.name} ${f.brand}` : f.name, query))
        .sort((a, b) => Number(!!a.genericKey) - Number(!!b.genericKey) || a.name.localeCompare(b.name, 'es'))
        .slice(0, limit);
}

/**
 * The saved foods for an ingredient as a recipe names it. When no food has
 * every word ("garbanzos secos remojados") the last ones are left out, one by
 * one. The food itself goes before what is made of it: "Huevo" before "Clara de huevo".
 */
export function findForRecipe(db: Db, name: string, limit = 12): Food[] {
    const words = normalizeForSearch(name)
        .split(/\s+/)
        .filter((w) => w && !/^(de|del|la|el|los|las|con|sin|of|the)$/.test(w))
        // "huevos" finds "Huevo".
        .map((w) => (w.length > 4 ? w.replace(/s$/, '') : w));
    for (let n = words.length; n > 0; n--) {
        const query = words.slice(0, n);
        const found = searchFoods(db, query.join(' '), Infinity);
        if (!found.length) continue;
        const starts = (f: Food) => Number(!normalizeForSearch(f.name).startsWith(query[0]));
        return found.sort((a, b) => starts(a) - starts(b) || Number(a.state === 'cooked') - Number(b.state === 'cooked') || a.name.length - b.name.length).slice(0, limit);
    }
    return [];
}

/** Below this only a loose word is shared, such as "diced". */
const LIKE = 0.6;

/** The user's own foods whose name is closest to a product's, best first. */
export function ownFoodsLike(db: Db, names: readonly string[], limit = 4): Food[] {
    const own = db.select().from(foods).where(isNull(foods.genericKey)).all();
    const prepared = new Map(own.map((f) => [f.id, [prepareName(f.name), prepareName(f.name, true)]]));
    return matchesForNames(names, own, (f) => prepared.get(f.id)!, limit)
        .filter((m) => m.score >= LIKE)
        .map((m) => m.item);
}

/** Foods logged lately, most recent first, each once. */
export function recentFoods(db: Db, limit = 8): Food[] {
    const rows = db
        .select({ id: logEntries.foodId, last: sql<number>`max(${logEntries.id})` })
        .from(logEntries)
        .where(isNotNull(logEntries.foodId))
        .groupBy(logEntries.foodId)
        .orderBy(desc(sql`max(${logEntries.id})`))
        .limit(limit)
        .all();
    return rows.map((r) => getFood(db, r.id!)).filter((f): f is Food => !!f);
}
