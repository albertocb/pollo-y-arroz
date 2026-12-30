import { parseDecimal } from '../common/numbers';
import { amountText, defaultUnit, toGrams, type AmountUnit } from '../nutrition/liquid';
import type { PickedFood } from '../nutrition/pickedFood';
import type { Part, RecipeLine } from './lines';
import { looseName } from './lines';
import type { ParsedLine } from './parseLine';

/** `rawGrams` is the text typed, in `unit` (grams when it is left out, as in drafts from before it existed). */
export type DraftAmount = {
    rawGrams: string;
    unit?: AmountUnit;
    /** The user typed the amount, so changing the unit corrects the unit and keeps the number. */
    typed?: boolean;
    density?: number | null;
};

/** The grams of an ingredient being written, or null while its amount is not a number. */
export function draftGrams(i: DraftAmount): number | null {
    const amount = parseDecimal(i.rawGrams);
    return amount == null ? null : toGrams(amount, i.unit ?? 'g', i.density);
}

/** A line of the recipe being written. What is left out was not in drafts from before it existed. */
export type DraftLine = Omit<PickedFood, 'foodId'> &
    DraftAmount & {
        /** Null for a line that is only words. */
        foodId: number | null;
        /** Key of its stage. */
        stage?: number | null;
        measure?: string;
        format?: string;
        estimated?: boolean;
        optional?: boolean;
        /** The user said it goes in without weighing. */
        unweighed?: boolean;
    };

export type DraftStage = { key: number; name: string; instructions: string; minutesMin: string; minutesMax: string; unattended: boolean; doneWhen: string };

/** What a recipe being written holds besides its name, photo and notes. Numbers are the text typed. */
export type DraftDetails = { kind: string | null; servingsMin: string; servingsMax: string; tins: string; tinCm: string; ovenC: string; ovenFanC: string; stages: DraftStage[]; ingredients: DraftLine[] };

export const EMPTY_DETAILS: DraftDetails = { kind: null, servingsMin: '', servingsMax: '', tins: '', tinCm: '', ovenC: '', ovenFanC: '', stages: [], ingredients: [] };

const NO_FOOD = { foodId: null, state: 'raw', kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, fiberKnown: false, density: null } as const;

export const newStage = (stages: readonly DraftStage[], name = '', unattended = false): DraftStage => ({ key: Math.max(0, ...stages.map((s) => s.key)) + 1, name, instructions: '', minutesMin: '', minutesMax: '', unattended, doneWhen: '' });

/** Stages one after another, each with a key of its own. */
export const appendStages = (stages: readonly DraftStage[], more: readonly { name: string; unattended: boolean }[]): DraftStage[] => more.reduce((all, s) => [...all, newStage(all, s.name, s.unattended)], [...stages]);

/** Nothing written in any of them and no ingredient inside: they can be swapped for others without losing work. */
export const untouched = ({ stages, ingredients }: Pick<DraftDetails, 'stages' | 'ingredients'>): boolean =>
    stages.every((s) => !s.instructions.trim() && !s.minutesMin.trim() && !s.minutesMax.trim() && !s.doneWhen.trim() && !ingredients.some((i) => i.stage === s.key));

/** A written line turned into one of the recipe, with the food picked for it or none. */
export function lineFrom(parsed: ParsedLine, food: PickedFood | null, stage: number | null): DraftLine {
    const written = { measure: parsed.measure ?? '', format: parsed.format ?? '', estimated: parsed.estimated, optional: parsed.optional, stage };
    const amount = parsed.amount == null ? '' : String(parsed.amount).replace('.', ',');
    // Without a food grams count for nothing, so they stay as how it is written.
    if (!food) return { ...NO_FOOD, ...written, estimated: false, name: parsed.name, rawGrams: '', measure: [parsed.measure, amount && `${amount} ${parsed.unit}`].filter(Boolean).join(', ') };
    // Millilitres need the food's density; without it they are not grams.
    if (parsed.unit === 'ml' && !food.density) return { ...food, ...written, rawGrams: '', measure: [parsed.measure, amount && `${amount} ml`].filter(Boolean).join(', ') };
    return { ...food, ...written, rawGrams: amount, unit: parsed.amount == null ? defaultUnit(food.density) : parsed.unit, typed: parsed.amount != null, unweighed: parsed.toTaste && parsed.amount == null };
}

export type LineProblem = 'grams' | 'name';

/** What stops a line from being saved: a food without grams that nobody said goes unweighed would lose its calories unnoticed. */
export function lineProblem(l: DraftLine): LineProblem | null {
    if (l.foodId == null) return l.name.trim() ? null : 'name';
    if (l.unweighed && !l.rawGrams.trim()) return null;
    const grams = draftGrams(l);
    return grams != null && grams > 0 ? null : 'grams';
}

export const draftPart = (l: DraftLine): Part => l.foodId ?? looseName(l);

const whole = (text: string) => {
    const n = parseDecimal(text);
    return n != null && n >= 1 ? Math.round(n) : null;
};

/** A box with something in it that is not a number above zero. */
const bad = (text: string) => !!text.trim() && whole(text) == null;
export const badNumbers = (d: DraftDetails): boolean => [d.servingsMin, d.servingsMax, d.tins, d.tinCm, d.ovenC, d.ovenFanC, ...d.stages.flatMap((s) => [s.minutesMin, s.minutesMax])].some(bad);

/** The draft as it is saved. A stage left without a name takes `unnamed`; one with nothing at all is dropped. */
export function fromDraft(d: DraftDetails, unnamed: (n: number) => string) {
    const stages = d.stages.filter((s) => s.name.trim() || !untouched({ stages: [s], ingredients: d.ingredients }));
    return {
        kind: d.kind?.trim() || null,
        servingsMin: whole(d.servingsMin),
        servingsMax: whole(d.servingsMax),
        tins: whole(d.tins),
        tinCm: d.tinCm.trim() ? parseDecimal(d.tinCm) : null,
        ovenC: whole(d.ovenC),
        ovenFanC: whole(d.ovenFanC),
        stages: stages.map((s, n) => ({ name: s.name.trim() || unnamed(n + 1), instructions: s.instructions, minutesMin: whole(s.minutesMin), minutesMax: whole(s.minutesMax), unattended: s.unattended, doneWhen: s.doneWhen })),
        ingredients: d.ingredients.map((l) => {
            const stage = stages.findIndex((s) => s.key === l.stage);
            return {
                foodId: l.foodId,
                name: l.name,
                rawGrams: l.foodId == null || !l.rawGrams.trim() ? null : draftGrams(l),
                stage: stage < 0 ? null : stage,
                measure: l.measure ?? null,
                format: l.format ?? null,
                estimated: !!l.estimated,
                optional: !!l.optional,
            };
        }),
    };
}

type SavedStage = { name: string; instructions: string | null; minutesMin: number | null; minutesMax: number | null; unattended: boolean; doneWhen: string | null };
type SavedDetails = { kind: string | null; servingsMin: number | null; servingsMax: number | null; tins: number | null; tinCm: number | null; ovenC: number | null; ovenFanC: number | null; stages: readonly SavedStage[]; ingredients: readonly RecipeLine[] };

const typed = (n: number | null) => (n == null ? '' : String(n).replace('.', ','));
/** The end of a range is left empty when there is none: "10", not "10 to 10". */
const until = (min: number | null, max: number | null) => (max === min ? '' : typed(max));

/** A saved recipe, ready to be edited. */
export function toDraft(r: SavedDetails): DraftDetails {
    return {
        kind: r.kind,
        servingsMin: typed(r.servingsMin),
        servingsMax: until(r.servingsMin, r.servingsMax),
        tins: typed(r.tins),
        tinCm: typed(r.tinCm),
        ovenC: typed(r.ovenC),
        ovenFanC: typed(r.ovenFanC),
        stages: r.stages.map((s, n) => ({ key: n + 1, name: s.name, instructions: s.instructions ?? '', minutesMin: typed(s.minutesMin), minutesMax: until(s.minutesMin, s.minutesMax), unattended: s.unattended, doneWhen: s.doneWhen ?? '' })),
        ingredients: r.ingredients.map((l) => {
            const unit = defaultUnit(l.density);
            return {
                ...l,
                state: l.state ?? 'raw',
                stage: l.stage == null ? null : l.stage + 1,
                rawGrams: l.rawGrams == null ? '' : amountText(l.rawGrams, unit, l.density),
                unit,
                unweighed: l.foodId != null && l.rawGrams == null,
                measure: l.measure ?? '',
                format: l.format ?? '',
            };
        }),
    };
}
