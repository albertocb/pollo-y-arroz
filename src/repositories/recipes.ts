import { desc, eq, sql } from 'drizzle-orm';
import { batches, batchIngredients, foods, recipeIngredients, recipes, type FREEZES } from '../db/schema';
import { batchTotal, type Nutrients } from '../domain/nutrition/batch';
import type { FoodState } from '../sources/genericFoods';
import type { Db } from './types';

export type Freezes = (typeof FREEZES)[number];
export type Recipe = typeof recipes.$inferSelect;
export type RecipeInput = { name: string; notes?: string | null; photoUri?: string | null; freezes?: Freezes | null; ingredients: { foodId: number; rawGrams: number }[] };
export type RecipeIngredient = { foodId: number; name: string; state: FoodState; rawGrams: number; kcal: number; protein: number; carbs: number; fat: number; fiber: number; fiberKnown: boolean };
export type LastBatch = { id: number; cookedOn: string; cookedGrams: number; portions: number | null; total: Nutrients };
export type RecipeDetail = Recipe & { ingredients: RecipeIngredient[]; total: Nutrients; lastBatch: LastBatch | null; timesCooked: number };
export type RecipeSummary = Recipe & { ingredientCount: number; timesCooked: number; lastCookedOn: string | null };

function check(recipe: RecipeInput): string {
    const name = recipe.name.trim();
    if (!name) throw new RangeError('a recipe needs a name');
    if (recipe.ingredients.length === 0) throw new RangeError('a recipe needs ingredients');
    for (const i of recipe.ingredients) if (!(i.rawGrams > 0)) throw new RangeError('ingredient grams must be more than 0');
    return name;
}

function fields(recipe: RecipeInput, name: string) {
    return { name, notes: recipe.notes?.trim() || null, photoUri: recipe.photoUri ?? null, freezes: recipe.freezes ?? null };
}

export function createRecipe(db: Db, recipe: RecipeInput): number {
    const name = check(recipe);
    return db.transaction((tx) => {
        const { id } = tx.insert(recipes).values(fields(recipe, name)).returning({ id: recipes.id }).get();
        tx.insert(recipeIngredients)
            .values(recipe.ingredients.map((i) => ({ recipeId: id, foodId: i.foodId, rawGrams: i.rawGrams })))
            .run();
        return id;
    });
}

/** Replaces a recipe's fields and ingredients. Batches already cooked keep their own amounts. */
export function updateRecipe(db: Db, id: number, recipe: RecipeInput): void {
    const name = check(recipe);
    db.transaction((tx) => {
        tx.update(recipes).set(fields(recipe, name)).where(eq(recipes.id, id)).run();
        tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id)).run();
        tx.insert(recipeIngredients)
            .values(recipe.ingredients.map((i) => ({ recipeId: id, foodId: i.foodId, rawGrams: i.rawGrams })))
            .run();
    });
}

/** Only the amounts, e.g. "keep this batch's amounts as the recipe from now on". */
export function setRecipeAmounts(db: Db, id: number, ingredients: { foodId: number; rawGrams: number }[]): void {
    const recipe = getRecipe(db, id);
    if (!recipe) throw new RangeError(`recipe ${id} does not exist`);
    updateRecipe(db, id, { ...recipe, ingredients });
}

export function setRecipePhoto(db: Db, id: number, photoUri: string | null): void {
    db.update(recipes).set({ photoUri }).where(eq(recipes.id, id)).run();
}

/** Deletes the recipe; batches cooked from it stay, without the link. */
export function deleteRecipe(db: Db, id: number): void {
    db.transaction((tx) => {
        tx.update(batches).set({ recipeId: null }).where(eq(batches.recipeId, id)).run();
        tx.delete(recipes).where(eq(recipes.id, id)).run();
    });
}

export function getRecipe(db: Db, id: number): RecipeDetail | undefined {
    const recipe = db.select().from(recipes).where(eq(recipes.id, id)).get();
    if (!recipe) return undefined;
    const ingredients = db
        .select({ foodId: recipeIngredients.foodId, name: foods.name, state: foods.state, rawGrams: recipeIngredients.rawGrams, kcal: foods.kcal, protein: foods.protein, carbs: foods.carbs, fat: foods.fat, fiber: foods.fiber, fiberKnown: foods.fiberKnown })
        .from(recipeIngredients)
        .innerJoin(foods, eq(foods.id, recipeIngredients.foodId))
        .where(eq(recipeIngredients.recipeId, id))
        .orderBy(recipeIngredients.id)
        .all();
    const cooked = db.select().from(batches).where(eq(batches.recipeId, id)).orderBy(desc(batches.cookedOn), desc(batches.id)).all();
    const last = cooked[0];
    return {
        ...recipe,
        ingredients,
        total: batchTotal(ingredients.map((i) => ({ rawGrams: i.rawGrams, per100g: i }))),
        timesCooked: cooked.length,
        lastBatch: last ? { id: last.id, cookedOn: last.cookedOn, cookedGrams: last.cookedGrams, portions: last.portions, total: last } : null,
    };
}

/** Every recipe, the most recently cooked (or created) first. */
export function listRecipes(db: Db): RecipeSummary[] {
    const rows = db
        .select({
            recipe: recipes,
            // Written out in full: Drizzle drops the table name from columns in a one-table select.
            ingredientCount: sql<number>`(select count(*) from recipe_ingredients ri where ri.recipe_id = recipes.id)`,
            timesCooked: sql<number>`(select count(*) from batches b where b.recipe_id = recipes.id)`,
            lastCookedOn: sql<string | null>`(select max(b.cooked_on) from batches b where b.recipe_id = recipes.id)`,
        })
        .from(recipes)
        .all();
    return rows
        .map((r) => ({ ...r.recipe, ingredientCount: r.ingredientCount, timesCooked: r.timesCooked, lastCookedOn: r.lastCookedOn }))
        .sort((a, b) => (b.lastCookedOn ?? b.createdAt).localeCompare(a.lastCookedOn ?? a.createdAt) || b.id - a.id);
}

/** Turns a batch cooked without a recipe into one, and links the batch to it. */
export function recipeFromBatch(db: Db, batchId: number): number {
    const batch = db.select().from(batches).where(eq(batches.id, batchId)).get();
    if (!batch) throw new RangeError(`batch ${batchId} does not exist`);
    if (batch.recipeId) return batch.recipeId;
    const ingredients = db.select({ foodId: batchIngredients.foodId, rawGrams: batchIngredients.rawGrams }).from(batchIngredients).where(eq(batchIngredients.batchId, batchId)).orderBy(batchIngredients.id).all();
    return db.transaction((tx) => {
        const id = createRecipe(tx as unknown as Db, { name: batch.name, ingredients });
        tx.update(batches).set({ recipeId: id }).where(eq(batches.id, batchId)).run();
        return id;
    });
}
