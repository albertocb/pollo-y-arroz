import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// First tables only; foods, batches and log entries come with v0.1.

export const profile = sqliteTable('profile', {
    id: integer('id').primaryKey(),
    sex: text('sex', { enum: ['male', 'female'] }),
    birthDate: text('birth_date'), // YYYY-MM-DD
    heightCm: real('height_cm'),
});

export const weighIns = sqliteTable('weigh_ins', {
    date: text('date').primaryKey(), // YYYY-MM-DD, one per day
    kg: real('kg').notNull(),
});
