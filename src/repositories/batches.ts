import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { batches, batchExtras, batchIngredients, foods, logEntries, recipes, shoppingItems } from '../db/schema';
import { batchTotal, remainingGrams, remainingPortions } from '../domain/nutrition/batch';
import type { Db } from './types';

export type Batch = typeof batches.$inferSelect;
export type BatchWithLeft = Batch & { takenGrams: number; leftGrams: number; leftPortions: number | null };
export type NewBatch = { name: string; cookedGrams: number; portions?: number | null; cookedOn: string; recipeId?: number | null; recipeScale?: number; ingredients: { foodId: number; rawGrams: number }[]; /** What went in without being weighed: a food or just its name. */ extras?: { foodId: number | null; name: string }[] };

/** Saves a batch with its raw ingredients and the totals they add up to, and takes them off the shop list. */
export function createBatch(db: Db, batch: NewBatch): number {
    const name = batch.name.trim();
    if (!name) throw new RangeError('a batch needs a name');
    if (!(batch.cookedGrams > 0)) throw new RangeError('the cooked batch must weigh more than 0 g');
    if (batch.portions != null && !(Number.isInteger(batch.portions) && batch.portions > 0)) throw new RangeError('portions must be a whole number');
    if (batch.ingredients.length === 0) throw new RangeError('a batch needs ingredients');
    return db.transaction((tx) => {
        const ids = [...new Set(batch.ingredients.map((i) => i.foodId))];
        const rows = tx.select().from(foods).where(inArray(foods.id, ids)).all();
        const byId = new Map(rows.map((f) => [f.id, f]));
        const total = batchTotal(
            batch.ingredients.map((i) => {
                const food = byId.get(i.foodId);
                if (!food) throw new RangeError(`food ${i.foodId} does not exist`);
                if (!(i.rawGrams > 0)) throw new RangeError('ingredient grams must be more than 0');
                return { rawGrams: i.rawGrams, per100g: food };
            }),
        );
        const { id } = tx
            .insert(batches)
            .values({ name, cookedGrams: batch.cookedGrams, portions: batch.portions ?? null, cookedOn: batch.cookedOn, recipeId: batch.recipeId ?? null, recipeScale: batch.recipeId && batch.recipeScale && batch.recipeScale > 0 ? batch.recipeScale : 1, ...total })
            .returning({ id: batches.id })
            .get();
        tx.insert(batchIngredients)
            .values(batch.ingredients.map((i) => ({ batchId: id, foodId: i.foodId, rawGrams: i.rawGrams })))
            .run();
        const extras = (batch.extras ?? []).map((e) => ({ batchId: id, foodId: e.foodId, name: e.foodId == null ? e.name.trim() : null }));
        if (extras.some((e) => e.foodId == null && !e.name)) throw new RangeError('an extra needs a food or a name');
        if (extras.length) tx.insert(batchExtras).values(extras).run();
        // What the shop bought for this batch is cooked now: it leaves "De tu compra".
        tx.delete(shoppingItems).where(and(inArray(shoppingItems.foodId, ids), eq(shoppingItems.use, 'cook'))).run();
        return id;
    });
}

function withLeft(batch: Batch, takenGrams: number): BatchWithLeft {
    return {
        ...batch,
        takenGrams,
        leftGrams: remainingGrams(batch.cookedGrams, takenGrams),
        leftPortions: batch.portions ? remainingPortions(batch.cookedGrams, batch.portions, takenGrams) : null,
    };
}

function takenByBatch(db: Db): Map<number, number> {
    const rows = db
        .select({ batchId: logEntries.batchId, grams: sql<number>`sum(${logEntries.grams})` })
        .from(logEntries)
        .groupBy(logEntries.batchId)
        .all();
    return new Map(rows.filter((r) => r.batchId != null).map((r) => [r.batchId!, r.grams]));
}

/** Batches not marked finished, newest first, with what is left of each. */
export function listActiveBatches(db: Db): BatchWithLeft[] {
    const taken = takenByBatch(db);
    return db
        .select()
        .from(batches)
        .where(isNull(batches.finishedAt))
        .orderBy(sql`${batches.cookedOn} desc, ${batches.id} desc`)
        .all()
        .map((b) => withLeft(b, taken.get(b.id) ?? 0));
}

export type BatchDetail = BatchWithLeft & {
    ingredients: { foodId: number; name: string; state: string; rawGrams: number; density: number | null }[];
    extras: { foodId: number | null; name: string }[];
    recipe: { id: number; name: string; photoUri: string | null; freezes: string | null } | null;
};

export function getBatch(db: Db, id: number): BatchDetail | undefined {
    const batch = db.select().from(batches).where(eq(batches.id, id)).get();
    if (!batch) return undefined;
    const recipe = batch.recipeId
        ? (db.select({ id: recipes.id, name: recipes.name, photoUri: recipes.photoUri, freezes: recipes.freezes }).from(recipes).where(eq(recipes.id, batch.recipeId)).get() ?? null)
        : null;
    const ingredients = db
        .select({ foodId: batchIngredients.foodId, name: foods.name, state: foods.state, rawGrams: batchIngredients.rawGrams, density: foods.density })
        .from(batchIngredients)
        .innerJoin(foods, eq(foods.id, batchIngredients.foodId))
        .where(eq(batchIngredients.batchId, id))
        .orderBy(batchIngredients.id)
        .all();
    const extras = db
        .select({ foodId: batchExtras.foodId, name: sql<string>`coalesce(${foods.name}, ${batchExtras.name})` })
        .from(batchExtras)
        .leftJoin(foods, eq(foods.id, batchExtras.foodId))
        .where(eq(batchExtras.batchId, id))
        .orderBy(batchExtras.id)
        .all();
    return { ...withLeft(batch, takenByBatch(db).get(id) ?? 0), ingredients, extras, recipe };
}

/** Hides an eaten-up batch from the lists; what was logged from it stays. */
export function finishBatch(db: Db, id: number, at = new Date().toISOString()): void {
    db.update(batches)
        .set({ finishedAt: at })
        .where(and(eq(batches.id, id), isNull(batches.finishedAt)))
        .run();
}
