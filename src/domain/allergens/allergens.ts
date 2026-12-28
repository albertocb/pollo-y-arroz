/**
 * The 14 allergens the EU and the UK make labels declare (Regulation
 * 1169/2011, annex II; docs/EVIDENCIA.md §6) and the fixed rules that say what
 * the app knows of a food. Pure, and always cautious:
 *
 * - no data is "unconfirmed", never "does not have it";
 * - only a label read by the user can say "not declared";
 * - when several things are true, the worst one is shown.
 */
export const ALLERGENS = ['gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soybeans', 'milk', 'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const PRESENCES = ['contains', 'may_contain', 'not_declared'] as const;
export type Presence = (typeof PRESENCES)[number];

/** `similar`: the generic food the user picked as the closest to the product. Like `off`, it only adds warnings. */
export const FACT_SOURCES = ['label', 'off', 'similar'] as const;
export type FactSource = (typeof FACT_SOURCES)[number];

/** One allergen the user has, and whether "may contain" warns too. */
export type UserAllergen = { allergen: Allergen; traces: boolean };

/** One thing known of a food. */
export type Fact = { allergen: Allergen; presence: Presence; source: FactSource; checkedOn: string };

/**
 * What a bundled generic food has by nature. `rest` says what the other
 * allergens are: `natural`, not in it because it is one unprocessed
 * ingredient; `unconfirmed`, because it is made of several and brands differ.
 */
export type GenericFacts = { contains: readonly Allergen[]; rest: 'natural' | 'unconfirmed'; unconfirmed?: readonly Allergen[] };

/** `traces_off`: it may contain it, and the user asked not to be warned of that. */
export type Status = 'contains' | 'may_contain' | 'unconfirmed' | 'traces_off' | 'not_declared' | 'by_nature';

/** Worst first. */
const ORDER: readonly Status[] = ['contains', 'may_contain', 'unconfirmed', 'traces_off', 'not_declared', 'by_nature'];

export type FoodCheck = { id: number; name: string; generic: GenericFacts | null; facts: readonly Fact[]; /** What its name, or the foods like it, point to. */ hints?: readonly Allergen[] };

/** What the app says of one of the user's allergens in a food or dish: the worst status, the foods that give it, and the others that warn of it too. */
export type Finding = { allergen: Allergen; status: Status; foods: { id: number; name: string }[]; /** Oldest label reading behind a "not declared". */ checkedOn: string | null; /** Unconfirmed foods that by their name seem to have it, whatever the status: taking out the worst one does not solve these. */ likely?: { id: number; name: string }[]; /** With `contains`, the foods that only may contain it. */ mayContain?: { id: number; name: string }[] };

function statusOf(food: FoodCheck, { allergen, traces }: UserAllergen): { status: Status; checkedOn: string | null } {
    const fact = food.facts.find((f) => f.allergen === allergen);
    // What a food is made of by nature is not undone by a label.
    if (food.generic?.contains.includes(allergen) || fact?.presence === 'contains') return { status: 'contains', checkedOn: null };
    if (fact?.presence === 'may_contain') return { status: traces ? 'may_contain' : 'traces_off', checkedOn: null };
    if (fact?.presence === 'not_declared' && fact.source === 'label') return { status: 'not_declared', checkedOn: fact.checkedOn };
    if (food.generic?.rest === 'natural' && !food.generic.unconfirmed?.includes(allergen)) return { status: 'by_nature', checkedOn: null };
    return { status: 'unconfirmed', checkedOn: null };
}

/**
 * Each of the user's allergens in a food or, with several, in the dish made
 * of them. With no foods at all nothing is known: everything is unconfirmed.
 */
export function check(foods: readonly FoodCheck[], user: readonly UserAllergen[]): Finding[] {
    return ALLERGENS.flatMap((allergen): Finding[] => {
        const mine = user.find((u) => u.allergen === allergen);
        if (!mine) return [];
        if (foods.length === 0) return [{ allergen, status: 'unconfirmed', foods: [], checkedOn: null }];
        const each = foods.map((food) => ({ id: food.id, name: food.name, hinted: !!food.hints?.includes(allergen), ...statusOf(food, mine) }));
        const status = ORDER.find((s) => each.some((e) => e.status === s))!;
        const behind = each.filter((e) => e.status === status);
        const dates = behind.map((e) => e.checkedOn).filter((d) => d != null);
        const named = (some: typeof each) => some.map(({ id, name }) => ({ id, name }));
        const likely = named(each.filter((e) => e.status === 'unconfirmed' && e.hinted));
        const mayContain = status === 'contains' ? named(each.filter((e) => e.status === 'may_contain')) : [];
        return [{ allergen, status, foods: named(behind), checkedOn: dates.sort()[0] ?? null, ...(likely.length ? { likely } : null), ...(mayContain.length ? { mayContain } : null) }];
    });
}

/** The findings that need a yes before going on: also what is only likely, until the label is gone through. */
export const alerts = (findings: readonly Finding[]): Finding[] => findings.filter((f) => f.status === 'contains' || f.status === 'may_contain' || !!f.likely);

/** Every food behind a warning, not only those of the worst status. */
export const warnedFoods = (f: Finding) => [...f.foods, ...(f.likely ?? []), ...(f.mayContain ?? [])];
