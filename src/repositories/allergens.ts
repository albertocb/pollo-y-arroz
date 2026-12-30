import { asc, eq, inArray, sql } from 'drizzle-orm';
import { batchExtras, batchIngredients, foodAllergens, foods, profile, recipeIngredients, userAllergens } from '../db/schema';
import { localDate } from '../domain/common/dates';
import { ALLERGENS, check, type Allergen, type Fact, type FactSource, type Finding, type FoodCheck, type Presence, type UserAllergen } from '../domain/allergens/allergens';
import { GENERIC_ALLERGENS } from '../domain/allergens/generic';
import { allergensInName } from '../domain/allergens/names';
import { partOf, type Part } from '../domain/recipes/lines';
import type { Db } from './types';

/** `declared` false: the user has never said, which is not the same as having none. */
export type UserAllergies = { declared: boolean; allergens: UserAllergen[] };

export function getUserAllergies(db: Db): UserAllergies {
    const row = db.select({ on: profile.allergiesDeclaredOn }).from(profile).get();
    const saved = db.select().from(userAllergens).all();
    return { declared: row?.on != null, allergens: ALLERGENS.flatMap((a) => saved.filter((s) => s.allergen === a)) };
}

/** Saves the whole answer; an empty list is "none". */
export function saveUserAllergies(db: Db, allergens: readonly UserAllergen[], today = localDate()): void {
    db.transaction((tx) => {
        tx.delete(userAllergens).run();
        if (allergens.length) tx.insert(userAllergens).values([...allergens]).run();
        tx.insert(profile).values({ id: 1, allergiesDeclaredOn: today }).onConflictDoUpdate({ target: profile.id, set: { allergiesDeclaredOn: today } }).run();
    });
}

/** What Open Food Facts says of a product: it only ever adds warnings. */
export type OffAllergens = { contains: Allergen[]; mayContain: Allergen[] };

/** With `similar`, also what the generic food picked for it contains. One fact per allergen, the worst. */
export function productFacts(off: OffAllergens | null, similar: readonly Allergen[] = [], today = localDate()): Fact[] {
    const { contains, mayContain } = off ?? { contains: [], mayContain: [] };
    const fact = (presence: Presence, source: FactSource) => (allergen: Allergen): Fact => ({ allergen, presence, source, checkedOn: today });
    return [
        ...contains.map(fact('contains', 'off')),
        ...similar.filter((a) => !contains.includes(a)).map(fact('contains', 'similar')),
        ...mayContain.filter((a) => !contains.includes(a) && !similar.includes(a)).map(fact('may_contain', 'off')),
    ];
}

/** Keeps what Open Food Facts and the similar food said when the product was added. A label the user read stays above it. */
export function saveProductAllergens(db: Db, foodId: number, off: OffAllergens | null, similar: readonly Allergen[] = [], today = localDate()): void {
    db.transaction((tx) => {
        const known = tx.select().from(foodAllergens).where(eq(foodAllergens.foodId, foodId)).all();
        if (known.some((f) => f.source === 'label')) return;
        tx.delete(foodAllergens).where(eq(foodAllergens.foodId, foodId)).run();
        const facts = productFacts(off, similar, today);
        if (facts.length) tx.insert(foodAllergens).values(facts.map((f) => ({ foodId, ...f }))).run();
    });
}

/** The label as the user read it, whole: what they did not mark, it does not declare. */
export function saveLabel(db: Db, foodId: number, marked: Partial<Record<Allergen, 'contains' | 'may_contain'>>, today = localDate()): void {
    db.transaction((tx) => {
        tx.delete(foodAllergens).where(eq(foodAllergens.foodId, foodId)).run();
        tx.insert(foodAllergens)
            .values(ALLERGENS.map((allergen) => ({ foodId, allergen, presence: marked[allergen] ?? ('not_declared' as const), source: 'label' as const, checkedOn: today })))
            .run();
    });
}

/**
 * What is known of each part, in the order asked: a food by its id, or an
 * ingredient written only in words, of which the name is all there is. Those
 * get ids below 0. A food that no longer exists counts as unknown.
 */
export function foodChecks(db: Db, parts: readonly Part[]): FoodCheck[] {
    const unique = [...new Set(parts)];
    const ids = unique.filter((p) => typeof p === 'number');
    const rows = ids.length ? db.select({ id: foods.id, name: foods.name, genericKey: foods.genericKey }).from(foods).where(inArray(foods.id, ids)).all() : [];
    const facts = ids.length ? db.select().from(foodAllergens).where(inArray(foodAllergens.foodId, ids)).all() : [];
    return unique.map((part, n) => {
        if (typeof part === 'string') {
            const hints = allergensInName(part);
            // "ajo, en láminas" is said as "ajo", unless how it goes in is what warns.
            const short = part.split(', ')[0];
            return { id: -1 - n, name: allergensInName(short).join() === hints.join() ? short : part, generic: null, facts: [], hints };
        }
        const food = rows.find((r) => r.id === part);
        return {
            id: part,
            name: food?.name ?? '?',
            generic: (food?.genericKey && GENERIC_ALLERGENS[food.genericKey]) || null,
            facts: facts.filter((f) => f.foodId === part),
            hints: food ? allergensInName(food.name) : [],
        };
    });
}

/** The user's allergens in these foods taken together: one food, or the ingredients of a dish, weighed or only written. */
export function checkFoods(db: Db, parts: readonly Part[]): Finding[] {
    const { allergens } = getUserAllergies(db);
    return allergens.length ? check(foodChecks(db, parts), allergens) : [];
}

/** The user's allergens in each food on its own, for lists. */
export function checkEach(db: Db, foodIds: readonly number[]): Map<number, Finding[]> {
    const { allergens } = getUserAllergies(db);
    const ids = [...new Set(foodIds)];
    if (!allergens.length) return new Map();
    const checks = foodChecks(db, ids);
    return new Map(ids.map((id, i) => [id, check([checks[i]], allergens)]));
}

/** Everything in each batch or recipe, weighed or not, in order. */
function dishParts(db: Db, kind: 'batch' | 'recipe', ids: readonly number[]): Map<number, Part[]> {
    const rows =
        kind === 'batch'
            ? [
                  ...db.select({ dish: batchIngredients.batchId, foodId: batchIngredients.foodId, name: sql<null>`null`, format: sql<null>`null` }).from(batchIngredients).where(inArray(batchIngredients.batchId, [...ids])).orderBy(asc(batchIngredients.id)).all(),
                  ...db.select({ dish: batchExtras.batchId, foodId: batchExtras.foodId, name: batchExtras.name, format: sql<null>`null` }).from(batchExtras).where(inArray(batchExtras.batchId, [...ids])).orderBy(asc(batchExtras.id)).all(),
              ]
            : db.select({ dish: recipeIngredients.recipeId, foodId: recipeIngredients.foodId, name: recipeIngredients.name, format: recipeIngredients.format }).from(recipeIngredients).where(inArray(recipeIngredients.recipeId, [...ids])).orderBy(asc(recipeIngredients.id)).all();
    return new Map(ids.map((id) => [id, rows.filter((r) => r.dish === id).map((r) => partOf({ ...r, name: r.name ?? '' }))]));
}

/** The user's allergens in each batch or recipe, through its ingredients, for lists. */
export function checkDishes(db: Db, kind: 'batch' | 'recipe', ids: readonly number[]): Map<number, Finding[]> {
    const { allergens } = getUserAllergies(db);
    if (!allergens.length || !ids.length) return new Map();
    const parts = dishParts(db, kind, ids);
    const all = [...new Set([...parts.values()].flat())];
    const checks = new Map(foodChecks(db, all).map((c, n) => [all[n], c]));
    return new Map(ids.map((id) => [id, check([...new Set(parts.get(id))].map((p) => checks.get(p)!), allergens)]));
}

/** What a batch is made of, also what was not weighed. */
export const batchParts = (db: Db, batchId: number): Part[] => dishParts(db, 'batch', [batchId]).get(batchId)!;

/** What is behind things that may be a food or a batch, for a whole meal. */
export function partsOf(db: Db, sources: readonly ({ foodId: number } | { batchId: number })[]): Part[] {
    return sources.flatMap((s) => ('foodId' in s ? [s.foodId] : batchParts(db, s.batchId)));
}
