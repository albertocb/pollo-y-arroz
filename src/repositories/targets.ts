import { trendWeights } from '../domain/energy/trend';
import { computeTargets, type Targets } from '../domain/targets/targets';
import { PHASE_RATES } from '../domain/targets/phases';
import { getProfile, type Profile } from './profile';
import type { Db } from './types';
import { listWeighIns } from './weighIns';

export type CurrentTargets = { targets: Targets; trendKg: number; profile: Profile };

/** Today's targets from the profile and the latest trend weight; null until both exist. */
export function currentTargets(db: Db, today: string): CurrentTargets | null {
    const profile = getProfile(db);
    const weighIns = listWeighIns(db).filter((w) => w.date <= today);
    if (!profile?.sex || !profile.birthDate || !profile.heightCm || !profile.activity || !profile.phase || weighIns.length === 0) return null;
    const trendKg = trendWeights(weighIns).at(-1)!.kg;
    const targets = computeTargets({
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
    return { targets, trendKg, profile };
}
