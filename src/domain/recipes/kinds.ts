/**
 * The kinds of recipe the app knows and the stages each one usually has. They
 * are only a start: picking a kind copies its stages into the recipe, where
 * they are renamed, moved or removed without touching any other recipe.
 * Names are in i18n (`stage.*`), so they are copied in the phone's language.
 */
export const RECIPE_KINDS = ['stew', 'cake', 'griddle', 'oven'] as const;
export type RecipeKind = (typeof RECIPE_KINDS)[number];

export type StageKey = 'pressure' | 'prep' | 'brown' | 'sofrito' | 'combine' | 'portion' | 'prepare' | 'beat' | 'flour' | 'bake' | 'cool' | 'assemble' | 'griddle' | 'rest';

export const KIND_STAGES: Readonly<Record<RecipeKind, readonly StageKey[]>> = {
    stew: ['pressure', 'prep', 'brown', 'sofrito', 'combine', 'portion'],
    cake: ['prepare', 'beat', 'flour', 'bake', 'cool', 'assemble'],
    griddle: ['prep', 'griddle', 'rest', 'portion'],
    oven: ['prep', 'bake', 'rest', 'portion'],
};

/** Stages that go on by themselves while something else is done. */
export const UNATTENDED: ReadonlySet<StageKey> = new Set(['pressure', 'bake', 'cool', 'rest']);

export const isRecipeKind = (kind: string | null | undefined): kind is RecipeKind => (RECIPE_KINDS as readonly string[]).includes(kind ?? '');
