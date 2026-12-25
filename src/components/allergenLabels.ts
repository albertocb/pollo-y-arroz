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

/** One line per allergen that is unconfirmed but, by the name, seems to be there. */
export function likelyLines(findings: readonly Finding[], dish: boolean): string[] {
    return findings.flatMap((f) => {
        if (!f.likely?.length) return [];
        const text = t('allergens.likely', { allergen: t(`allergen.${f.allergen}`).toLowerCase() });
        return [dish ? `${text}: ${names({ ...f, foods: f.likely })}` : text];
    });
}

/** Every line that warns, worst first. */
export const alertLines = (findings: readonly Finding[], dish: boolean): string[] => [...lines(findings, 'contains', dish), ...likelyLines(findings, dish), ...lines(findings, 'may_contain', dish)];

/** "Contiene leche · Puede contener soja", or null when there is nothing to warn of. */
export function alertLabel(findings: readonly Finding[] | undefined, dish = false): string | null {
    const found = alerts(findings ?? []);
    return found.length ? alertLines(found, dish).join(' · ') : null;
}
