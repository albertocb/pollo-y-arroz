import { asc, eq } from 'drizzle-orm';
import { weighIns } from '../db/schema';
import type { Db } from './types';

/** One weigh-in per day: weighing again the same day replaces it. */
export function saveWeighIn(db: Db, date: string, kg: number): void {
    if (!(kg > 20 && kg < 400)) throw new RangeError('weight out of range');
    db.insert(weighIns).values({ date, kg }).onConflictDoUpdate({ target: weighIns.date, set: { kg } }).run();
}

export function deleteWeighIn(db: Db, date: string): void {
    db.delete(weighIns).where(eq(weighIns.date, date)).run();
}

export function listWeighIns(db: Db) {
    return db.select().from(weighIns).orderBy(asc(weighIns.date)).all();
}
