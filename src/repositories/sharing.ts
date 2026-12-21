import { and, asc, gte, lte } from 'drizzle-orm';
import { intakes, logEntries } from '../db/schema';
import { addDays } from '../domain/common/dates';
import { sumAmounts } from '../domain/intake/intake';
import { listIncompleteDays } from './incompleteDays';
import { totalOf } from './log';
import { currentTargets } from './targets';
import type { Db } from './types';

/** Days before today that EarnBurn can see. */
export const SHARED_DAYS = 28;

/** A row of `daily_intake` in shared-health-contract (contract version 1). Null is "not logged", never zero. */
export type DailyIntakeRow = {
    date: string;
    kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    kcal_target: number | null;
    protein_target_g: number | null;
    carbs_target_g: number | null;
    fat_target_g: number | null;
    water_ml: number | null;
    caffeine_mg: number | null;
    creatine_g: number | null;
    collagen_g: number | null;
    vitamin_c_mg: number | null;
    vitamin_d_ug: number | null;
    is_complete: boolean;
};

/**
 * What EarnBurn sees: the totals of each day with something logged, without the
 * time or the name of anything. Targets go only with today, as those of earlier
 * days are not kept.
 */
export function dailyIntakeRows(db: Db, today: string): DailyIntakeRow[] {
    const from = addDays(today, -SHARED_DAYS);
    const entries = db.select().from(logEntries).where(and(gte(logEntries.date, from), lte(logEntries.date, today))).orderBy(asc(logEntries.date)).all();
    const taken = db.select().from(intakes).where(and(gte(intakes.date, from), lte(intakes.date, today))).all();
    const incomplete = new Set(listIncompleteDays(db, from, today));
    const targets = currentTargets(db, today)?.targets;
    const dates = [...new Set([...entries, ...taken].map((x) => x.date))].sort();
    return dates.map((date) => {
        const meals = entries.filter((e) => e.date === date);
        const eaten = totalOf(meals);
        const amounts = sumAmounts(taken.filter((i) => i.date === date));
        const goal = date === today ? targets : undefined;
        return {
            date,
            kcal: eaten.kcal,
            protein_g: eaten.protein,
            carbs_g: eaten.carbs,
            fat_g: eaten.fat,
            kcal_target: goal?.kcal ?? null,
            protein_target_g: goal?.protein ?? null,
            carbs_target_g: goal?.carbs ?? null,
            fat_target_g: goal?.fat ?? null,
            water_ml: amounts.waterMl,
            caffeine_mg: amounts.caffeineMg,
            creatine_g: amounts.creatineG,
            collagen_g: amounts.collagenG,
            vitamin_c_mg: amounts.vitaminCMg,
            vitamin_d_ug: amounts.vitaminDUg,
            // A day with only water or a capsule says nothing about what was eaten.
            is_complete: date < today && meals.length > 0 && !incomplete.has(date),
        };
    });
}
