import { sql } from 'drizzle-orm';
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import * as schema from '../db/schema';
import type { Db } from './types';

/**
 * Every table of the app, parents before the rows that point at them, so
 * they can be filled in this order with foreign keys on. A new table must be
 * added here or it would be missing from the copies (tests/backup.test.js).
 */
const TABLES: SQLiteTable[] = [
    schema.profile,
    schema.weighIns,
    schema.foods,
    schema.recipes,
    schema.recipeStages,
    schema.recipeIngredients,
    schema.batches,
    schema.batchIngredients,
    schema.batchExtras,
    schema.logEntries,
    schema.patternSlots,
    schema.patternItems,
    schema.skippedSlots,
    schema.incompleteDays,
    schema.dayMarks,
    schema.intakeItems,
    schema.intakes,
    schema.shoppingItems,
    schema.productLinks,
    schema.handledPurchases,
    schema.userAllergens,
    schema.foodAllergens,
];

const APP = 'pollo-y-arroz';
/** Version of the file's own layout; the tables inside follow `schema`. */
const FORMAT = 1;
/** Rows per INSERT: far from SQLite's limit of values, and few statements. */
const CHUNK = 200;

/** A row as SQLite keeps it: column names, booleans as 0 and 1. */
export type BackupRow = Record<string, string | number | null>;
export type BackupTables = Record<string, BackupRow[]>;

/** Settings kept outside the database. Sharing with EarnBurn is left out: it is turned on by hand on each phone. */
export type BackupSettings = { theme?: string; scanDestination?: string; reminders?: boolean; autoCheckUpdates?: boolean };

export type Backup = {
    app: typeof APP;
    format: number;
    /** Index of the last migration the data went through. */
    schema: number;
    createdAt: string; // ISO date-time
    appVersion: string | null;
    settings: BackupSettings;
    tables: BackupTables;
    /** Recipe photos in base64 by file name; `recipes.photo_uri` holds that name inside a copy. */
    photos: Record<string, string>;
};

/** not_backup: some other file. newer: made by a later version of the app. damaged: ours, but cut or altered. */
export type BackupProblem = 'not_backup' | 'newer' | 'damaged';
export class BackupError extends Error {
    constructor(readonly problem: BackupProblem) {
        super(`backup: ${problem}`);
    }
}

/** All the rows of all the tables. */
export function dumpTables(db: Db): BackupTables {
    // One transaction, so nothing changes between one table and the next.
    return db.transaction((tx) => Object.fromEntries(TABLES.map((table) => [getTableConfig(table).name, tx.all<BackupRow>(sql`SELECT * FROM ${table}`).map((row) => ({ ...row }))])));
}

export function makeBackup(content: Pick<Backup, 'schema' | 'createdAt' | 'appVersion' | 'settings' | 'tables' | 'photos'>): Backup {
    return { app: APP, format: FORMAT, ...content };
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Reads a copy and checks it before anything on the phone is touched. */
export function parseBackup(text: string, currentSchema: number): Backup {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        // A copy cut halfway is no longer JSON, but still starts like one.
        throw new BackupError(text.slice(0, 100).includes(`"app":"${APP}"`) ? 'damaged' : 'not_backup');
    }
    if (!isObject(data) || data.app !== APP) throw new BackupError('not_backup');
    if (typeof data.format !== 'number' || typeof data.schema !== 'number') throw new BackupError('damaged');
    if (data.format > FORMAT || data.schema > currentSchema) throw new BackupError('newer');
    const { tables, photos, settings, createdAt } = data;
    if (!isObject(tables) || !isObject(photos) || !isObject(settings) || typeof createdAt !== 'string' || Number.isNaN(Date.parse(createdAt))) throw new BackupError('damaged');
    if (!Object.values(photos).every((p) => typeof p === 'string')) throw new BackupError('damaged');
    for (const table of TABLES) {
        const { name, columns } = getTableConfig(table);
        const rows = tables[name];
        // A copy from before the table existed does not have it.
        if (rows === undefined && data.schema < currentSchema) continue;
        if (!Array.isArray(rows)) throw new BackupError('damaged');
        for (const row of rows) {
            if (!isObject(row)) throw new BackupError('damaged');
            for (const column of columns) {
                const value = row[column.name];
                if (value == null) continue;
                if (typeof value !== (column.getSQLType() === 'text' ? 'string' : 'number')) throw new BackupError('damaged');
            }
        }
    }
    return data as Backup;
}

/**
 * Replaces everything in the database with the rows of a copy: all or
 * nothing. A column the copy does not have takes its default value.
 */
export function restoreTables(db: Db, tables: BackupTables): void {
    try {
        db.transaction((tx) => {
            for (const table of [...TABLES].reverse()) tx.run(sql`DELETE FROM ${table}`);
            for (const table of TABLES) {
                const { name, columns } = getTableConfig(table);
                const rows = tables[name] ?? [];
                if (rows.length === 0) continue;
                // Only the app's own columns, never a name taken from the file.
                const present = columns.map((c) => c.name).filter((c) => c in rows[0]);
                const names = sql.join(present.map((c) => sql.identifier(c)), sql`, `);
                for (let i = 0; i < rows.length; i += CHUNK) {
                    const values = rows.slice(i, i + CHUNK).map((row) => sql`(${sql.join(present.map((c) => sql`${row[c] ?? null}`), sql`, `)})`);
                    tx.run(sql`INSERT INTO ${table} (${names}) VALUES ${sql.join(values, sql`, `)}`);
                }
            }
        });
    } catch {
        // The database refused a row (a missing food, a repeated id): it stays as it was.
        throw new BackupError('damaged');
    }
}

export type BackupSummary = { days: number; recipes: number; batches: number; weighIns: number };

/** What a copy holds, for the user to recognise it. */
export function summarize(tables: BackupTables): BackupSummary {
    const count = (name: string) => tables[name]?.length ?? 0;
    return {
        days: new Set([...(tables.log_entries ?? []), ...(tables.intakes ?? [])].map((r) => r.date)).size,
        recipes: count('recipes'),
        batches: count('batches'),
        weighIns: count('weigh_ins'),
    };
}
