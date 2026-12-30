import { amountLabel } from '../domain/nutrition/liquid';
import { draftGrams, type DraftLine } from '../domain/recipes/draft';
import { isRecipeKind, KIND_STAGES, UNATTENDED, type RecipeKind } from '../domain/recipes/kinds';
import { t } from '../i18n';

/** A kind as it is shown: the app's own in the phone's language, the user's as they wrote it. */
export const kindName = (kind: string) => (isRecipeKind(kind) ? t(`kind.${kind}`) : kind);

/** The usual stages of a kind the app knows, named in the phone's language, ready to be copied into a recipe. */
export const usualStages = (kind: RecipeKind) => KIND_STAGES[kind].map((key) => ({ name: t(`stage.${key}`), unattended: UNATTENDED.has(key) }));

type Written = { rawGrams: number | null; measure: string | null; estimated: boolean; density: number | null };

/** "600 g", "1 cda. (14 g)", "2 medianas (~400 g)", "2 hojas". The grams are the real ones; the measure, how it is said. */
export function quantityText({ rawGrams, measure, estimated, density }: Written): string {
    const grams = rawGrams == null ? '' : `${estimated ? '~' : ''}${amountLabel(rawGrams, density)}`;
    return measure && grams ? `${measure} (${grams})` : measure || grams;
}

export const draftQuantity = (l: DraftLine) => quantityText({ rawGrams: l.foodId != null && l.rawGrams.trim() ? draftGrams(l) : null, measure: l.measure?.trim() || null, estimated: !!l.estimated, density: l.density ?? null });
