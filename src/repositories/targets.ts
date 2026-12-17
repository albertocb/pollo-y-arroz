import { addDays } from '../domain/common/dates';
import { adaptiveMaintenance, type AdaptiveMaintenance } from '../domain/energy/adaptive';
import { trendWeights } from '../domain/energy/trend';
import { PHASE_RATES } from '../domain/targets/phases';
import { computeTargets, formulaExpenditure, type TargetInput, type Targets } from '../domain/targets/targets';
import { listIncompleteDays } from './incompleteDays';
import { kcalByDay } from './log';
import { getProfile, type Profile } from './profile';
import type { Db } from './types';
import { listWeighIns } from './weighIns';

export type CurrentTargets = { targets: Targets; trendKg: number; profile: Profile; adaptive: AdaptiveMaintenance };

/**
 * Maintenance for `today` from the logs and weigh-ins, starting from the
 * formula for these body data (EVIDENCIA §4). Whole days only.
 */
export function estimateMaintenance(db: Db, body: Parameters<typeof formulaExpenditure>[0]): AdaptiveMaintenance {
    const { resting, maintenance } = formulaExpenditure(body);
    return adaptiveMaintenance({
        intake: kcalByDay(db, '0000-01-01', addDays(body.today, -1)),
        weighIns: listWeighIns(db),
        today: body.today,
        formula: maintenance,
        resting,
        incompleteDays: listIncompleteDays(db),
    });
}

/** Targets for these inputs with the maintenance measured from the user's data, once there is enough. */
export function targetsWithData(db: Db, input: Omit<TargetInput, 'measuredMaintenance'>): { targets: Targets; adaptive: AdaptiveMaintenance } {
    const adaptive = estimateMaintenance(db, input);
    const targets = computeTargets({ ...input, measuredMaintenance: adaptive.source === 'data' ? adaptive.kcal : null });
    return { targets, adaptive };
}

/** Today's targets from the profile and the latest trend weight; null until both exist. */
export function currentTargets(db: Db, today: string): CurrentTargets | null {
    const profile = getProfile(db);
    const weighIns = listWeighIns(db).filter((w) => w.date <= today);
    if (!profile?.sex || !profile.birthDate || !profile.heightCm || !profile.activity || !profile.phase || weighIns.length === 0) return null;
    const trendKg = trendWeights(weighIns).at(-1)!.kg;
    const { targets, adaptive } = targetsWithData(db, {
        sex: profile.sex,
        birthDate: profile.birthDate,
        heightCm: profile.heightCm,
        activity: profile.activity,
        phase: profile.phase,
        ratePctPerWeek: profile.ratePctPerWeek ?? PHASE_RATES[profile.phase].default,
        kg: trendKg,
        bodyFatPct: profile.bodyFatPct,
        today,
    });
    return { targets, trendKg, profile, adaptive };
}
