import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';
import * as schema from './schema';

// The change listener lets screens refresh when any table changes (useDbQuery).
const expoDb = openDatabaseSync('pollo_y_arroz.db', { enableChangeListener: true });

// SQLite leaves foreign keys off on every new connection.
expoDb.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export const db = drizzle(expoDb, { schema });
