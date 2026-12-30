import { parseDecimal } from '../common/numbers';

/**
 * Reads an ingredient written the way recipes are ("2 cdas. de aceite de
 * oliva 27 g", "400 g cebolla en dados (2 medianas)"), with fixed rules, so a
 * long recipe goes in line by line. What it gets wrong is corrected on the
 * ingredient's own screen; words it does not know stay in the name.
 */
export type ParsedLine = { name: string; amount: number | null; unit: 'g' | 'ml'; measure: string | null; format: string | null; estimated: boolean; toTaste: boolean; optional: boolean };

const NUMBER = String.raw`(?:\d+\s*[½¼¾]|\d+(?:[.,/]\d+)?|[½¼¾⅓⅔]|unas?|un|media|medio|an?|half)`;
const UNITS = String.raw`(?:cucharad(?:it)?as?|cdtas?|cditas?|cdas?|cs|cp|tazas?|vasos?|pizcas?|pu[ñn]ados?|chorr(?:it)?os?|hojas?|dientes?|cabezas?|ramas?|ram(?:ill|it)(?:et)?[eo]s?|manojos?|latas?|botes?|tarros?|sobres?|rebanadas?|lonchas?|barras?|unidades|unidad|uds?|tablespoons?|teaspoons?|tbsps?|tsps?|cups?|pinch(?:es)?|cloves?|leaves|leaf|sprigs?|heads?|tins?|cans?|slices?|handfuls?|sticks?)`;
const QUANTITY = new RegExp(String.raw`^(${NUMBER}(?:\s*(?:-|–|a|o|to|or)\s*${NUMBER})?(?:\s+${UNITS}\b\.?)?(?:\s+(?:rasas?|colmadas?|level|heaped)\b)?)(?:\s+(?:de|of)\b)?\s+(?=\S)`, 'i');
const UNIT_LAST = new RegExp(String.raw`\s${UNITS}\.?(?:\s+(?:rasas?|colmadas?))?$`, 'i');
const WEIGHT = /(~|≈|\b(?:unos|unas|aprox\.?|about|around)\s+)?\s*\b(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s*(kilos?|kg|gramos?|grams?|grs?|g|mililitros?|ml|litros?|l)\b\.?(?:\s+(?:de|of)\b)?/i;
const TASTE = /[\s,]*\b(al gusto|a gusto|to taste)\b\.?/i;
const OPTIONAL = /[\s,;(]*\b(?:opcional(?:es)?|optional)\b[\s,;:)]*/i;
const FORMAT = /\s+((?:en|cortad[oa]s? en|cut into|in)\s+(?:\S+\s+){0,2}?(?:dados?|cubos?|cubitos?|l[aá]minas?|rodajas?|tiras?|juliana|trozos?|cuartos|mitades|aros|brunoise|dientes|virutas|chunks|cubes|slices|strips|halves|quarters|rings)\b.*)$/i;

const tidy = (text: string) => text.replace(/\s+/g, ' ').replace(/\s+([,.;)])/g, '$1').replace(/^[\s,;:·-]+|[\s,;:·-]+$/g, '');

export function parseLine(line: string): ParsedLine {
    let text = line.replace(/\s+/g, ' ').trim();
    const optional = OPTIONAL.test(text);
    // Only the word goes: "coco rallado, opcional", "opcional: coco rallado".
    if (optional) text = tidy(text.replace(OPTIONAL, ' '));
    let amount: number | null = null;
    let unit: 'g' | 'ml' = 'g';
    let estimated = false;
    const weight = WEIGHT.exec(text);
    if (weight) {
        // "1.000 g" is a thousand; "1.5 kg" is one and a half.
        const number = parseDecimal(/^\d{1,3}(\.\d{3})+$/.test(weight[2]) ? weight[2].replace(/\./g, '') : weight[2]);
        const word = weight[3].toLowerCase();
        const thousand = /^(k|l)/.test(word);
        if (number != null && number > 0) {
            // Two decimals at most, without the tail floating point leaves.
            amount = Math.round(number * (thousand ? 1000 : 1) * 100) / 100;
            unit = /^(m|l)/.test(word) ? 'ml' : 'g';
            estimated = !!weight[1];
            text = tidy(`${text.slice(0, weight.index)} ${text.slice(weight.index + weight[0].length)}`);
        }
    }
    let measure: string | null = null;
    let toTaste = false;
    const taste = TASTE.exec(text);
    if (taste) {
        measure = taste[1].toLowerCase();
        toTaste = true;
        text = tidy(text.replace(TASTE, ''));
    }
    const quantity = QUANTITY.exec(`${text} `);
    if (quantity && !measure) {
        measure = tidy(quantity[1]);
        text = tidy(text.slice(quantity[0].length));
    }
    let format: string | null = null;
    const inside = /\s*\(([^()]*)\)/.exec(text);
    if (inside) {
        const note = tidy(inside[1]);
        text = tidy(text.replace(inside[0], ' '));
        // "(2 medianas)" is how much; "(sin piel)" is how it goes in.
        if (note && !measure && /^[\d½¼¾⅓⅔]/.test(note)) measure = note;
        else format = note || null;
    }
    const add = (more: string) => (format = format ? `${more}, ${format}` : more);
    const comma = /,(?!\d)/.exec(text);
    if (comma) {
        const rest = tidy(text.slice(comma.index + 1));
        if (rest) add(rest);
        text = tidy(text.slice(0, comma.index));
    }
    const cut = FORMAT.exec(text);
    if (cut) {
        add(tidy(cut[1]));
        text = tidy(text.slice(0, cut.index));
    }
    return { name: text, amount, unit, measure, format, estimated, toTaste, optional };
}

/** "2 hojas" goes on with "de laurel"; "2 medianas" does not. */
export const endsInUnit = (measure: string | null) => !!measure && UNIT_LAST.test(measure.trim());
