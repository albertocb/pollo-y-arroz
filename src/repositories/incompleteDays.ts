import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { incompleteDays } from '../db/schema';
import type { Db } from './types';

/** Marks a day as half logged (it will not count for maintenance) or counts it again. */
export function setDayIncomplete(db: Db, date: string, incomplete: boolean): void {
    if (incomplete) db.insert(incompleteDays).values({ date }).onConflictDoNothing().run();
    else db.delete(incompleteDays).where(eq(incompleteDays.date, date)).run();
}

export function isDayIncomplete(db: Db, date: string): boolean {
    return db.select().from(incompleteDays).where(eq(incompleteDays.date, date)).get() != null;
}

/** Days marked as incomplete, oldest first, optionally between two dates (both included). */
export function listIncompleteDays(db: Db, from = '0000-01-01', to = '9999-12-31'): string[] {
    return db
        .select()
        .from(incompleteDays)
        .where(and(gte(incompleteDays.date, from), lte(incompleteDays.date, to)))
        .orderBy(asc(incompleteDays.date))
        .all()
        .map((d) => d.date);
}
