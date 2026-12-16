import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** One row (id 1): body data, phase and rate. Nutrients and targets are derived, never stored here. */
export const profile = sqliteTable('profile', {
    id: integer('id').primaryKey(),
    sex: text('sex', { enum: ['male', 'female'] }),
    birthDate: text('birth_date'), // YYYY-MM-DD
    heightCm: real('height_cm'),
    activity: text('activity', { enum: ['sedentary', 'light', 'moderate', 'high', 'very_high'] }),
    phase: text('phase', { enum: ['bulk', 'maintain', 'cut'] }),
    ratePctPerWeek: real('rate_pct_per_week'), // signed: +0.25 gains, −0.5 loses
    bodyFatPct: real('body_fat_pct'),
    bodyFatMethod: text('body_fat_method', { enum: ['bioimpedance', 'skinfolds', 'dexa', 'visual'] }),
});

export const weighIns = sqliteTable('weigh_ins', {
    date: text('date').primaryKey(), // YYYY-MM-DD, one per day
    kg: real('kg').notNull(),
});

/** Foods, always per 100 g and with their state: a cooked weight never meets a raw value. */
export const foods = sqliteTable(
    'foods',
    {
        id: integer('id').primaryKey({ autoIncrement: true }),
        /** Stable key of a bundled generic food (null for the user's own). */
        genericKey: text('generic_key').unique(),
        name: text('name').notNull(),
        state: text('state', { enum: ['raw', 'cooked', 'ready'] }).notNull(),
        kcal: real('kcal').notNull(),
        protein: real('protein').notNull(),
        carbs: real('carbs').notNull(),
        fat: real('fat').notNull(),
        fiber: real('fiber').notNull().default(0),
        /** Where the values come from, shown to the user (licences: docs/PRODUCTO.md). */
        source: text('source').notNull(),
        /** EAN/UPC of a packaged food, so scanning it again finds it without the network. */
        barcode: text('barcode').unique(),
        brand: text('brand'),
        createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
    },
    (t) => [index('foods_name_idx').on(t.name)],
);

/** How well a dish keeps in the freezer, as the user found it. */
export const FREEZES = ['well', 'ok', 'poorly'] as const;

/**
 * A dish the user cooks again and again: its usual raw ingredients. Each
 * batch starts from it and may change the amounts; the recipe stays as it was.
 */
export const recipes = sqliteTable('recipes', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    notes: text('notes'),
    /** A photo kept in the app's own folder, never uploaded. */
    photoUri: text('photo_uri'),
    freezes: text('freezes', { enum: FREEZES }),
    createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
});

export const recipeIngredients = sqliteTable('recipe_ingredients', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    recipeId: integer('recipe_id')
        .notNull()
        .references(() => recipes.id, { onDelete: 'cascade' }),
    foodId: integer('food_id')
        .notNull()
        .references(() => foods.id),
    rawGrams: real('raw_grams').notNull(),
});

/** A batch cooked at once: raw ingredients added up, the whole thing weighed after cooking. */
export const batches = sqliteTable('batches', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    cookedGrams: real('cooked_grams').notNull(),
    portions: integer('portions'), // containers it was split into, if any
    // Totals of the raw ingredients, kept so editing a food later does not rewrite the batch.
    kcal: real('kcal').notNull(),
    protein: real('protein').notNull(),
    carbs: real('carbs').notNull(),
    fat: real('fat').notNull(),
    fiber: real('fiber').notNull(),
    cookedOn: text('cooked_on').notNull(), // YYYY-MM-DD
    finishedAt: text('finished_at'),
    /** The recipe it was cooked from, if any; the batch keeps its own amounts. */
    recipeId: integer('recipe_id').references(() => recipes.id, { onDelete: 'set null' }),
    /** How many times the recipe this batch is (1.5 = one and a half); its changes are measured against that. */
    recipeScale: real('recipe_scale').notNull().default(1),
});

export const batchIngredients = sqliteTable('batch_ingredients', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    batchId: integer('batch_id')
        .notNull()
        .references(() => batches.id, { onDelete: 'cascade' }),
    foodId: integer('food_id')
        .notNull()
        .references(() => foods.id),
    rawGrams: real('raw_grams').notNull(),
});

/** What was eaten. Nutrients are absolute and copied at logging time, so history never changes. */
export const logEntries = sqliteTable(
    'log_entries',
    {
        id: integer('id').primaryKey({ autoIncrement: true }),
        date: text('date').notNull(), // YYYY-MM-DD
        meal: text('meal', { enum: ['breakfast', 'lunch', 'snack', 'dinner'] }).notNull(),
        foodId: integer('food_id').references(() => foods.id, { onDelete: 'set null' }),
        batchId: integer('batch_id').references(() => batches.id, { onDelete: 'set null' }),
        name: text('name').notNull(),
        grams: real('grams').notNull(),
        kcal: real('kcal').notNull(),
        protein: real('protein').notNull(),
        carbs: real('carbs').notNull(),
        fat: real('fat').notNull(),
        fiber: real('fiber').notNull(),
        createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
    },
    (t) => [index('log_entries_date_idx').on(t.date), index('log_entries_batch_idx').on(t.batchId)],
);
