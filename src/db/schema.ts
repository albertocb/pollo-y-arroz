import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { ALLERGENS, FACT_SOURCES, PRESENCES } from '../domain/allergens/allergens';
import { LINK_USES, SHOP_USES } from '../domain/shopping/purchases';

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
    /** Null means the default for the sex (docs/EVIDENCIA.md §10). */
    waterTargetMl: real('water_target_ml'),
    /** Null means the default limit; never above it. */
    caffeineLimitMg: real('caffeine_limit_mg'),
    /** Usual training days as digits, 1 Monday … 7 Sunday ("1245"). */
    trainingWeekdays: text('training_weekdays'),
    /** The day the training/rest split was turned on; null while it is off. */
    trainingSince: text('training_since'), // YYYY-MM-DD
    /** The day the user said which allergies they have, or that they have none. Null: never said, which is not "none". */
    allergiesDeclaredOn: text('allergies_declared_on'), // YYYY-MM-DD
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
        /** False when the label or source gave no fibre: `fiber` is then 0 but means "no data", not "none". */
        fiberKnown: integer('fiber_known', { mode: 'boolean' }).notNull().default(true),
        /** Where the values come from, shown to the user (licences: docs/PRODUCTO.md). */
        source: text('source').notNull(),
        /** EAN/UPC of a packaged food, so scanning it again finds it without the network. */
        barcode: text('barcode').unique(),
        brand: text('brand'),
        /** Net weight of the pack in grams (from Open Food Facts or typed), so a quick batch starts from it. */
        packGrams: real('pack_grams'),
        /**
         * Density in g/ml of a food measured by volume (a drink, oil): it is shown per 100 ml and
         * its amounts in ml. Null: measured by weight. The rest of the row is in grams either way.
         */
        density: real('density'),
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
    /** Key of a kind the app knows (domain/recipes/kinds.ts) or the user's own words. */
    kind: text('kind'),
    /** How many servings it gives; both the same when it is not a range. */
    servingsMin: integer('servings_min'),
    servingsMax: integer('servings_max'),
    tins: integer('tins'),
    tinCm: real('tin_cm'),
    /** Oven temperature without and with a fan: a recipe may give either or both. */
    ovenC: integer('oven_c'),
    ovenFanC: integer('oven_fan_c'),
    createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
});

/** The steps of a recipe, in order. A kind's usual ones are copied here, so changing a kind never changes a recipe. */
export const recipeStages = sqliteTable(
    'recipe_stages',
    {
        id: integer('id').primaryKey({ autoIncrement: true }),
        recipeId: integer('recipe_id')
            .notNull()
            .references(() => recipes.id, { onDelete: 'cascade' }),
        position: integer('position').notNull(), // from 0
        name: text('name').notNull(),
        instructions: text('instructions'),
        minutesMin: integer('minutes_min'),
        minutesMax: integer('minutes_max'),
        /** Goes on by itself, as a pressure cooker does. */
        unattended: integer('unattended', { mode: 'boolean' }).notNull().default(false),
        /** How to tell it is done: "a skewer comes out clean". */
        doneWhen: text('done_when'),
    },
    (t) => [index('recipe_stages_recipe_idx').on(t.recipeId)],
);

/**
 * The lines of a recipe's ingredients. The same food may be in several. A
 * line has a food, or only a `name` ("laurel"), which has no nutrients and
 * whose allergens are never confirmed. Without grams it adds no calories.
 */
export const recipeIngredients = sqliteTable('recipe_ingredients', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    recipeId: integer('recipe_id')
        .notNull()
        .references(() => recipes.id, { onDelete: 'cascade' }),
    stageId: integer('stage_id').references(() => recipeStages.id, { onDelete: 'set null' }),
    foodId: integer('food_id').references(() => foods.id),
    /** Only for a line without a food. */
    name: text('name'),
    rawGrams: real('raw_grams'),
    /** How the amount is written: "1 cda. rasa", "2 medianas". The grams are what counts. */
    measure: text('measure'),
    /** How it goes in: "en dados de 2 cm". */
    format: text('format'),
    /** The grams are a guess, such as those of two medium onions. */
    estimated: integer('estimated', { mode: 'boolean' }).notNull().default(false),
    /** Left out of the nutrients unless it is picked when cooking. */
    optional: integer('optional', { mode: 'boolean' }).notNull().default(false),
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
    /** Some ingredient had no fibre data: `fiber` is what is known, the real total is higher. */
    fiberPartial: integer('fiber_partial', { mode: 'boolean' }).notNull().default(false),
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

/**
 * What went into a batch without being weighed (salt, bay leaves, butter for
 * the tin): no nutrients, but it counts for allergens, even if the recipe
 * changes or is deleted later.
 */
export const batchExtras = sqliteTable('batch_extras', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    batchId: integer('batch_id')
        .notNull()
        .references(() => batches.id, { onDelete: 'cascade' }),
    foodId: integer('food_id').references(() => foods.id),
    /** What the recipe called it when there is no food. */
    name: text('name'),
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
        /** Copied from the food or batch: the fibre logged is a lower bound. */
        fiberPartial: integer('fiber_partial', { mode: 'boolean' }).notNull().default(false),
        createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
    },
    (t) => [index('log_entries_date_idx').on(t.date), index('log_entries_batch_idx').on(t.batchId)],
);

/** The two fixed day patterns: Monday to Friday, and Saturday and Sunday. */
export const DAY_KINDS = ['weekday', 'weekend'] as const;

/**
 * A meal slot of a day pattern: when it usually happens and an optional name
 * ("Batido post-entreno"). A slot without a row here uses the default time.
 */
export const patternSlots = sqliteTable(
    'pattern_slots',
    {
        id: integer('id').primaryKey({ autoIncrement: true }),
        kind: text('kind', { enum: DAY_KINDS }).notNull(),
        meal: text('meal', { enum: ['breakfast', 'lunch', 'snack', 'dinner'] }).notNull(),
        time: text('time').notNull(), // HH:MM
        label: text('label'),
        enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
    },
    (t) => [uniqueIndex('pattern_slots_kind_meal_idx').on(t.kind, t.meal)],
);

/**
 * What a slot usually holds. Only a suggestion: nothing reaches the log until
 * the user goes through it and confirms it. A batch item remembers its recipe,
 * so a newer batch of the same dish can take the place of a finished one.
 */
export const patternItems = sqliteTable(
    'pattern_items',
    {
        id: integer('id').primaryKey({ autoIncrement: true }),
        kind: text('kind', { enum: DAY_KINDS }).notNull(),
        meal: text('meal', { enum: ['breakfast', 'lunch', 'snack', 'dinner'] }).notNull(),
        foodId: integer('food_id').references(() => foods.id, { onDelete: 'cascade' }),
        batchId: integer('batch_id').references(() => batches.id, { onDelete: 'set null' }),
        recipeId: integer('recipe_id').references(() => recipes.id, { onDelete: 'set null' }),
        name: text('name').notNull(),
        grams: real('grams').notNull(),
        /** The day it was saved: earlier days are not counted as missing this meal. */
        since: text('since'), // YYYY-MM-DD
    },
    (t) => [index('pattern_items_kind_meal_idx').on(t.kind, t.meal)],
);

/** A slot the user said they did not have that day, so it is not pending nor reminded. */
export const skippedSlots = sqliteTable(
    'skipped_slots',
    {
        date: text('date').notNull(), // YYYY-MM-DD
        meal: text('meal', { enum: ['breakfast', 'lunch', 'snack', 'dinner'] }).notNull(),
    },
    (t) => [primaryKey({ columns: [t.date, t.meal] })],
);

/**
 * Days the user marked as half logged: they stay in the diary but do not
 * count when measuring maintenance (docs/EVIDENCIA.md §4).
 */
export const incompleteDays = sqliteTable('incomplete_days', {
    date: text('date').primaryKey(), // YYYY-MM-DD
});

/**
 * Days said to be training or rest, each with the day it was said. The latest
 * one said by a day is what counted that day, so the target of a day gone by
 * never changes because of what is marked later.
 */
export const dayMarks = sqliteTable(
    'day_marks',
    {
        date: text('date').notNull(), // YYYY-MM-DD
        setOn: text('set_on').notNull(), // YYYY-MM-DD
        training: integer('training', { mode: 'boolean' }).notNull(),
    },
    (t) => [primaryKey({ columns: [t.date, t.setOn] })],
);

export const INTAKE_KINDS = ['caffeine', 'creatine', 'protein', 'collagen', 'vitamin_d', 'vitamin_c', 'other'] as const;

/** What one dose gives. Null means unknown or not applicable, never zero. */
const intakeAmounts = {
    waterMl: real('water_ml'),
    caffeineMg: real('caffeine_mg'),
    creatineG: real('creatine_g'),
    collagenG: real('collagen_g'),
    vitaminCMg: real('vitamin_c_mg'),
    vitaminDUg: real('vitamin_d_ug'),
};

/** A drink or supplement the user takes: one button on Today. */
export const intakeItems = sqliteTable('intake_items', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    kind: text('kind', { enum: INTAKE_KINDS }).notNull(),
    /** Daily doses that count as done; caffeine has none to reach. */
    dosesPerDay: integer('doses_per_day').notNull().default(1),
    ...intakeAmounts,
    /** The food behind a product with calories (shake, collagen) and the grams of it in one dose. */
    foodId: integer('food_id').references(() => foods.id, { onDelete: 'set null' }),
    foodGrams: real('food_grams'),
    /** Removed from the buttons; what was taken stays. */
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
});

/**
 * Water, caffeine and supplements taken. Apart from `log_entries` because a
 * glass of water is not a meal: it must not close a slot of the pattern nor
 * make an empty day look logged. Amounts are copied, so history never changes.
 */
export const intakes = sqliteTable(
    'intakes',
    {
        id: integer('id').primaryKey({ autoIncrement: true }),
        date: text('date').notNull(), // YYYY-MM-DD
        time: text('time'), // HH:MM, null when logged for another day without saying when
        itemId: integer('item_id').references(() => intakeItems.id, { onDelete: 'set null' }),
        name: text('name').notNull(),
        doses: real('doses').notNull().default(1),
        ...intakeAmounts,
        /** The meal entry that holds its calories; deleting it deletes this too. */
        logEntryId: integer('log_entry_id').references(() => logEntries.id, { onDelete: 'cascade' }),
        /** Logged with its button, on its own: its entry does not count as having had that meal. */
        fromButton: integer('from_button', { mode: 'boolean' }).notNull().default(false),
        createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
    },
    (t) => [index('intakes_date_idx').on(t.date), index('intakes_log_entry_idx').on(t.logEntryId)],
);

/**
 * The weekly shop, scanned one product after another: foods bought to cook
 * that are offered first when picking a batch's ingredients ("De tu compra").
 * A food leaves the list once a batch uses it, or when the user takes it off.
 * Only which foods, never how many grams are left: a pantry count is work to
 * keep right and changes nothing in what is eaten (Alberto, 2026-12-21).
 */
export const shoppingItems = sqliteTable('shopping_items', {
    foodId: integer('food_id')
        .primaryKey()
        .references(() => foods.id, { onDelete: 'cascade' }),
    addedAt: text('added_at').notNull(), // ISO date-time, so the last scanned come first
    /** To cook in a batch, or eaten as it is. */
    use: text('use', { enum: SHOP_USES }).notNull().default('cook'),
    /** Grams of the pack bought this time, when the receipt said; the food keeps the usual one. */
    packGrams: real('pack_grams'),
});

/**
 * Which food a product on a receipt is, as the user said once. Its key is
 * what the shop prints, not Buen Rollo's id, which changes if it is
 * reinstalled. The code is '' when the receipt has none.
 */
export const productLinks = sqliteTable(
    'product_links',
    {
        supermarketId: text('supermarket_id').notNull(),
        code: text('code').notNull().default(''),
        receiptName: text('receipt_name').notNull(),
        /** Null only with `ignore`. */
        foodId: integer('food_id').references(() => foods.id, { onDelete: 'cascade' }),
        use: text('use', { enum: LINK_USES }).notNull(),
        linkedOn: text('linked_on').notNull(), // YYYY-MM-DD
    },
    (t) => [primaryKey({ columns: [t.supermarketId, t.code, t.receiptName] })],
);

/** Purchases already gone through, so they are not offered again while Buen Rollo still shares them. */
export const handledPurchases = sqliteTable('handled_purchases', {
    purchaseId: text('purchase_id').primaryKey(),
    purchasedOn: text('purchased_on').notNull(), // YYYY-MM-DD
});

/** What the user is allergic to. No rows means "none" only once `profile.allergiesDeclaredOn` is set. */
export const userAllergens = sqliteTable('user_allergens', {
    allergen: text('allergen', { enum: ALLERGENS }).primaryKey(),
    /** Whether "may contain" also gives a warning. */
    traces: integer('traces', { mode: 'boolean' }).notNull().default(true),
});

/**
 * What is known of a food's allergens. A missing row means "unconfirmed",
 * never "does not have it". What the bundled foods have by nature is in the
 * code (domain/allergens/generic.ts), so restoring an old copy cannot lose it.
 */
export const foodAllergens = sqliteTable(
    'food_allergens',
    {
        foodId: integer('food_id')
            .notNull()
            .references(() => foods.id, { onDelete: 'cascade' }),
        allergen: text('allergen', { enum: ALLERGENS }).notNull(),
        presence: text('presence', { enum: PRESENCES }).notNull(),
        /** Only the label, read by the user, can say "not declared". */
        source: text('source', { enum: FACT_SOURCES }).notNull(),
        checkedOn: text('checked_on').notNull(), // YYYY-MM-DD
    },
    (t) => [primaryKey({ columns: [t.foodId, t.allergen] })],
);
