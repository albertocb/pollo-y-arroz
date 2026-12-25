import { asc, eq, inArray } from 'drizzle-orm';
import { batchIngredients, foodAllergens, foods, profile, recipeIngredients, userAllergens } from '../db/schema';
import { localDate } from '../domain/common/dates';
import { ALLERGENS, check, type Allergen, type Fact, type FactSource, type Finding, type FoodCheck, type Presence, type UserAllergen } from '../domain/allergens/allergens';
import { GENERIC_ALLERGENS } from '../domain/allergens/generic';
import { allergensInName } from '../domain/allergens/names';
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

/** What is known of each food, in the order asked; a food that no longer exists counts as unknown. */
export function foodChecks(db: Db, foodIds: readonly number[]): FoodCheck[] {
    const ids = [...new Set(foodIds)];
    if (ids.length === 0) return [];
    const rows = db.select({ id: foods.id, name: foods.name, genericKey: foods.genericKey }).from(foods).where(inArray(foods.id, ids)).all();
    const facts = db.select().from(foodAllergens).where(inArray(foodAllergens.foodId, ids)).all();
    return ids.map((id) => {
        const food = rows.find((r) => r.id === id);
        return {
            id,
            name: food?.name ?? '?',
            generic: (food?.genericKey && GENERIC_ALLERGENS[food.genericKey]) || null,
            facts: facts.filter((f) => f.foodId === id),
            hints: food ? allergensInName(food.name) : [],
        };
    });
}

/** The user's allergens in these foods taken together: one food, or the ingredients of a dish. */
export function checkFoods(db: Db, foodIds: readonly number[]): Finding[] {
    const { allergens } = getUserAllergies(db);
    return allergens.length ? check(foodChecks(db, foodIds), allergens) : [];
}

/** The user's allergens in each food on its own, for lists. */
export function checkEach(db: Db, foodIds: readonly number[]): Map<number, Finding[]> {
    const { allergens } = getUserAllergies(db);
    const ids = [...new Set(foodIds)];
    if (!allergens.length) return new Map();
    const checks = foodChecks(db, ids);
    return new Map(ids.map((id, i) => [id, check([checks[i]], allergens)]));
}

/** The user's allergens in each batch or recipe, through its ingredients, for lists. */
export function checkDishes(db: Db, kind: 'batch' | 'recipe', ids: readonly number[]): Map<number, Finding[]> {
    const { allergens } = getUserAllergies(db);
    if (!allergens.length || !ids.length) return new Map();
    const rows =
        kind === 'batch'
            ? db.select({ dish: batchIngredients.batchId, foodId: batchIngredients.foodId }).from(batchIngredients).where(inArray(batchIngredients.batchId, [...ids])).orderBy(asc(batchIngredients.id)).all()
            : db.select({ dish: recipeIngredients.recipeId, foodId: recipeIngredients.foodId }).from(recipeIngredients).where(inArray(recipeIngredients.recipeId, [...ids])).orderBy(asc(recipeIngredients.id)).all();
    const checks = new Map(foodChecks(db, rows.map((r) => r.foodId)).map((c) => [c.id, c]));
    return new Map(
        ids.map((id) => {
            const foodIds = new Set(rows.filter((r) => r.dish === id).map((r) => r.foodId));
            return [id, check([...foodIds].map((f) => checks.get(f)!), allergens)];
        }),
    );
}

export function batchFoodIds(db: Db, batchId: number): number[] {
    return db.select({ id: batchIngredients.foodId }).from(batchIngredients).where(eq(batchIngredients.batchId, batchId)).orderBy(asc(batchIngredients.id)).all().map((r) => r.id);
}

/** The foods behind things that may be a food or a batch, for a whole meal. */
export function foodIdsOf(db: Db, sources: readonly ({ foodId: number } | { batchId: number })[]): number[] {
    return sources.flatMap((s) => ('foodId' in s ? [s.foodId] : batchFoodIds(db, s.batchId)));
}
