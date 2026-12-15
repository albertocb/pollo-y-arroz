import type { ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import type * as schema from '../db/schema';

/** The app's database; repositories take it as an argument so tests can pass their own. */
export type Db = ExpoSQLiteDatabase<typeof schema>;
