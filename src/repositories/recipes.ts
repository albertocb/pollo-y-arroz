import { desc, eq, sql } from 'drizzle-orm';
import { createBatch } from './batches';
import { batches, batchExtras, batchIngredients, foods, recipeIngredients, recipes, recipeStages, type FREEZES } from '../db/schema';
import { batchTotal, type Nutrients } from '../domain/nutrition/batch';
import { isRecipeKind } from '../domain/recipes/kinds';
import { countedLines, keepAmounts, type RecipeLine } from '../domain/recipes/lines';
import { range } from '../domain/recipes/summary';
import type { Db } from './types';

export type Freezes = (typeof FREEZES)[number];
export type Recipe = typeof recipes.$inferSelect;
export type RecipeStage = Omit<typeof recipeStages.$inferSelect, 'id' | 'recipeId' | 'position'>;
/** A line to save: a food with its grams, a food without them, or only a name. */
export type RecipeLineInput = { foodId?: number | null; name?: string | null; rawGrams?: number | null; stage?: number | null; measure?: string | null; format?: string | null; estimated?: boolean; optional?: boolean };
export type RecipeInput = { name: string; ingredients: RecipeLineInput[]; stages?: (Pick<RecipeStage, 'name'> & Partial<RecipeStage>)[] } & Partial<Omit<Recipe, 'id' | 'name' | 'createdAt'>>;
export type LastBatch = { id: number; cookedOn: string; cookedGrams: number; portions: number | null; total: Nutrients };
/** `ingredients` are all the lines, in order; `total` counts only the weighed ones that are not optional. */
export type RecipeDetail = Recipe & { stages: RecipeStage[]; ingredients: RecipeLine[]; total: Nutrients; lastBatch: LastBatch | null; timesCooked: number };
export type RecipeSummary = Recipe & { ingredientCount: number; timesCooked: number; lastCookedOn: string | null };

function check(recipe: RecipeInput): string {
    const name = recipe.name.trim();
    if (!name) throw new RangeError('a recipe needs a name');
    if (recipe.ingredients.length === 0) throw new RangeError('a recipe needs ingredients');
    for (const i of recipe.ingredients) {
        if (i.foodId == null && !i.name?.trim()) throw new RangeError('an ingredient needs a food or a name');
        if (i.rawGrams != null && !(i.rawGrams > 0)) throw new RangeError('ingredient grams must be more than 0');
        // Its calories would be missing without anyone noticing.
        if (i.foodId == null && i.rawGrams != null) throw new RangeError('grams need a food to count');
        if (i.stage != null && !recipe.stages?.[i.stage]) throw new RangeError('the ingredient belongs to no stage');
    }
    if (recipe.stages?.some((s) => !s.name.trim())) throw new RangeError('a stage needs a name');
    return name;
}

function fields(recipe: RecipeInput, name: string) {
    const servings = range(recipe.servingsMin, recipe.servingsMax);
    return {
        name,
        notes: recipe.notes?.trim() || null,
        photoUri: recipe.photoUri ?? null,
        freezes: recipe.freezes ?? null,
        kind: recipe.kind?.trim() || null,
        servingsMin: servings?.min ?? null,
        servingsMax: servings?.max ?? null,
        tins: recipe.tins ?? null,
        tinCm: recipe.tinCm ?? null,
        ovenC: recipe.ovenC ?? null,
        ovenFanC: recipe.ovenFanC ?? null,
    };
}

/** Writes the stages and then the lines, which point at them. */
function insertContent(tx: Pick<Db, 'insert'>, recipeId: number, recipe: RecipeInput): void {
    const stageIds = (recipe.stages ?? []).map((s, position) => {
        const minutes = range(s.minutesMin, s.minutesMax);
        return tx
            .insert(recipeStages)
            .values({ recipeId, position, name: s.name.trim(), instructions: s.instructions?.trim() || null, minutesMin: minutes?.min ?? null, minutesMax: minutes?.max ?? null, unattended: !!s.unattended, doneWhen: s.doneWhen?.trim() || null })
            .returning({ id: recipeStages.id })
            .get().id;
    });
    tx.insert(recipeIngredients)
        .values(
            recipe.ingredients.map((i) => ({
                recipeId,
                stageId: i.stage == null ? null : stageIds[i.stage],
                foodId: i.foodId ?? null,
                name: i.foodId == null ? i.name!.trim() : null,
                rawGrams: i.rawGrams ?? null,
                measure: i.measure?.trim() || null,
                format: i.format?.trim() || null,
                estimated: !!i.estimated,
                optional: !!i.optional,
            })),
        )
        .run();
}

export function createRecipe(db: Db, recipe: RecipeInput): number {
    const name = check(recipe);
    return db.transaction((tx) => {
        const { id } = tx.insert(recipes).values(fields(recipe, name)).returning({ id: recipes.id }).get();
        insertContent(tx, id, recipe);
        return id;
    });
}

/** Replaces a recipe's fields, stages and ingredients. Batches already cooked keep their own amounts. */
export function updateRecipe(db: Db, id: number, recipe: RecipeInput): void {
    const name = check(recipe);
    db.transaction((tx) => {
        tx.update(recipes).set(fields(recipe, name)).where(eq(recipes.id, id)).run();
        tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id)).run();
        tx.delete(recipeStages).where(eq(recipeStages.recipeId, id)).run();
        insertContent(tx, id, recipe);
    });
}

/**
 * Only the amounts, e.g. "keep this batch's amounts as the recipe from now
 * on". Stages, and lines that are not weighed, stay. A batch cooked `scale`
 * times leaves a recipe that gives that many more servings.
 */
export function setRecipeAmounts(db: Db, id: number, amounts: { foodId: number; rawGrams: number; optional?: boolean }[], scale = 1): void {
    const recipe = getRecipe(db, id);
    if (!recipe) throw new RangeError(`recipe ${id} does not exist`);
    const { lines, added } = keepAmounts(recipe.ingredients, amounts);
    const servings = (n: number | null) => (n == null ? null : Math.max(1, Math.round(n * scale)));
    updateRecipe(db, id, { ...recipe, servingsMin: servings(recipe.servingsMin), servingsMax: servings(recipe.servingsMax), ingredients: [...lines, ...added] });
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
    const saved = db.select().from(recipeStages).where(eq(recipeStages.recipeId, id)).orderBy(recipeStages.position, recipeStages.id).all();
    const ingredients = db
        .select({ line: recipeIngredients, food: foods })
        .from(recipeIngredients)
        .leftJoin(foods, eq(foods.id, recipeIngredients.foodId))
        .where(eq(recipeIngredients.recipeId, id))
        .orderBy(recipeIngredients.id)
        .all()
        .map(({ line, food }): RecipeLine => {
            const stage = saved.findIndex((s) => s.id === line.stageId);
            return {
                stage: stage < 0 ? null : stage,
                foodId: line.foodId,
                name: food?.name ?? line.name ?? '',
                state: food?.state ?? null,
                rawGrams: line.rawGrams,
                measure: line.measure,
                format: line.format,
                estimated: line.estimated,
                optional: line.optional,
                kcal: food?.kcal ?? 0,
                protein: food?.protein ?? 0,
                carbs: food?.carbs ?? 0,
                fat: food?.fat ?? 0,
                fiber: food?.fiber ?? 0,
                fiberKnown: food?.fiberKnown ?? false,
                density: food?.density ?? null,
            };
        });
    const cooked = db.select().from(batches).where(eq(batches.recipeId, id)).orderBy(desc(batches.cookedOn), desc(batches.id)).all();
    const last = cooked[0];
    return {
        ...recipe,
        stages: saved.map(({ id: _id, recipeId: _recipeId, position: _position, ...stage }) => stage),
        ingredients,
        total: batchTotal(countedLines(ingredients).map((i) => ({ rawGrams: i.rawGrams, per100g: i }))),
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
    const extras = db.select({ foodId: batchExtras.foodId, name: batchExtras.name }).from(batchExtras).where(eq(batchExtras.batchId, batchId)).orderBy(batchExtras.id).all();
    return db.transaction((tx) => {
        const id = createRecipe(tx as unknown as Db, { name: batch.name, ingredients: [...ingredients, ...extras] });
        tx.update(batches).set({ recipeId: id }).where(eq(batches.id, batchId)).run();
        return id;
    });
}

/** The kinds the user has written, each with the stages of their latest recipe of it, to start another one alike. */
export function ownKinds(db: Db): { kind: string; stages: Pick<RecipeStage, 'name' | 'unattended'>[] }[] {
    const rows = db.select({ id: recipes.id, kind: recipes.kind }).from(recipes).orderBy(desc(recipes.id)).all();
    const latest = new Map<string, { kind: string; id: number }>();
    for (const r of rows) {
        const key = r.kind?.toLocaleLowerCase('es');
        if (r.kind && key && !isRecipeKind(r.kind) && !latest.has(key)) latest.set(key, { kind: r.kind, id: r.id });
    }
    return [...latest.values()].map(({ kind, id }) => ({
        kind,
        stages: db.select({ name: recipeStages.name, unattended: recipeStages.unattended }).from(recipeStages).where(eq(recipeStages.recipeId, id)).orderBy(recipeStages.position).all(),
    }));
}

/** Recipes that use a food, the most recently cooked first: "another batch of…" after scanning it. */
export function recipesWithFood(db: Db, foodId: number): RecipeSummary[] {
    const ids = new Set(
        db
            .select({ recipeId: recipeIngredients.recipeId })
            .from(recipeIngredients)
            .where(eq(recipeIngredients.foodId, foodId))
            .all()
            .map((r) => r.recipeId),
    );
    return listRecipes(db).filter((r) => ids.has(r.id));
}

export type QuickBatch = {
    name: string;
    foodId: number;
    rawGrams: number;
    /** Cooking oil, weighed like any ingredient (docs/PRODUCTO.md: the oil goes in whole). */
    oil?: { foodId: number; grams: number } | null;
    cookedGrams: number;
    portions?: number | null;
    cookedOn: string;
    /** Keep it as a recipe, so the same pack can be cooked again in one tap. */
    saveAsRecipe: boolean;
};

/**
 * A batch of one food (and its oil): a tray of chicken breasts grilled for
 * two or three meals. Saved as a recipe of the same name, or linked to the
 * one that already exists, so it is offered again next time.
 */
export function createQuickBatch(db: Db, batch: QuickBatch): { batchId: number; recipeId: number | null } {
    const ingredients = [{ foodId: batch.foodId, rawGrams: batch.rawGrams }];
    if (batch.oil && batch.oil.grams > 0) ingredients.push({ foodId: batch.oil.foodId, rawGrams: batch.oil.grams });
    return db.transaction((tx) => {
        const d = tx as unknown as Db;
        let recipeId: number | null = null;
        if (batch.saveAsRecipe) {
            const name = batch.name.trim().toLocaleLowerCase('es');
            const same = recipesWithFood(d, batch.foodId).find((r) => r.name.trim().toLocaleLowerCase('es') === name);
            recipeId = same?.id ?? createRecipe(d, { name: batch.name, ingredients });
        }
        const batchId = createBatch(d, { name: batch.name, cookedGrams: batch.cookedGrams, portions: batch.portions, cookedOn: batch.cookedOn, recipeId, ingredients });
        return { batchId, recipeId };
    });
}
