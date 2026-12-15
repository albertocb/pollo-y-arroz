import { eq } from 'drizzle-orm';
import { profile } from '../db/schema';
import type { Db } from './types';

export type Profile = typeof profile.$inferSelect;
export type ProfileValues = Omit<typeof profile.$inferInsert, 'id'>;

const ID = 1;

export function getProfile(db: Db): Profile | undefined {
    return db.select().from(profile).where(eq(profile.id, ID)).get();
}

export function saveProfile(db: Db, values: ProfileValues): void {
    db.insert(profile)
        .values({ ...values, id: ID })
        .onConflictDoUpdate({ target: profile.id, set: values })
        .run();
}
