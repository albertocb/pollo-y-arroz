import { alerts, type Allergen, type Finding, type Status } from '../domain/allergens/allergens';
import { t } from '../i18n';

/** "leche, gluten" with the first letter up: "Leche, gluten". */
export function allergenNames(allergens: readonly Allergen[]): string {
    const names = allergens.map((a) => t(`allergen.${a}`).toLowerCase()).join(', ');
    return names.charAt(0).toUpperCase() + names.slice(1);
}

const date = (iso: string) => iso.split('-').reverse().join('/');

const names = (f: Finding) => [...new Set(f.foods.map((x) => x.name))].join(', ');

/** One line per finding of that status. In a dish, it says which ingredients are behind it. */
export function lines(findings: readonly Finding[], status: Status, dish: boolean): string[] {
    return findings
        .filter((f) => f.status === status)
        .map((f) => {
            const text = t(`allergens.${status}`, { allergen: t(`allergen.${f.allergen}`).toLowerCase(), date: f.checkedOn ? date(f.checkedOn) : '' });
            const because = status === 'contains' || status === 'may_contain' || status === 'unconfirmed' || status === 'traces_off';
            return dish && because && f.foods.length ? `${text}: ${names(f)}` : text;
        });
}

/** "leche, soja y sésamo". */
const listed = (words: readonly string[]) => (words.length < 2 ? words.join() : `${words.slice(0, -1).join(', ')} ${t('allergens.and')} ${words.at(-1)}`);

/** Every line that warns, worst first. In a dish, allergens from the same ingredients share a line, so a long name is said once. */
export function alertLines(findings: readonly Finding[], dish: boolean): string[] {
    const group = (key: 'contains' | 'likely' | 'may_contain', found: readonly Finding[]) => {
        const byFoods = new Map<string, string[]>();
        for (const f of found) {
            const foods = dish ? names(f) : '';
            byFoods.set(foods, [...(byFoods.get(foods) ?? []), t(`allergen.${f.allergen}`).toLowerCase()]);
        }
        return [...byFoods].map(([foods, allergens]) => {
            const text = t(`allergens.${key}`, { allergen: listed(allergens) });
            return foods ? `${text}: ${foods}` : text;
        });
    };
    return [
        ...group('contains', findings.filter((f) => f.status === 'contains')),
        ...group('likely', findings.flatMap((f) => (f.likely?.length ? [{ ...f, foods: f.likely }] : []))),
        ...group('may_contain', findings.flatMap((f) => (f.status === 'may_contain' ? [f] : f.mayContain?.length ? [{ ...f, foods: f.mayContain }] : []))),
    ];
}

/** "Contiene leche · Puede contener soja", or null when there is nothing to warn of. */
export function alertLabel(findings: readonly Finding[] | undefined, dish = false): string | null {
    const found = alerts(findings ?? []);
    return found.length ? alertLines(found, dish).join(' · ') : null;
}
