import { normalizeForSearch } from '../common/text';

/**
 * Finds the generic foods that best match a product name, such as
 * "Specially Selected Roasted Mixed Nuts 250g" → "Nuts, mixed". Names of
 * generic foods lead with the food itself ("Rosemary, fresh"), so a match
 * must contain that first word. Spanish words the user types are turned into
 * the English ones of CoFID first ("romero" → "rosemary").
 */

/** Words that say nothing about which food it is. */
const STOP = new Set([
    'and', 'with', 'in', 'of', 'the', 'a', 'for', 'from', 'by', 'or', 'pack', 'selected', 'specially', 'premium', 'finest', 'value', 'essential', 'organic', 'british', 'uk', 'natural', 'classic', 'original', 'style', 'new',
    'y', 'con', 'de', 'del', 'la', 'el', 'los', 'las', 'en', 'para', 'al',
]);

/**
 * Common Spanish food words and their English name in CoFID. Phrases first,
 * so "frutos secos" becomes "nuts" before "secos" is read alone.
 */
const SPANISH: [string, string][] = [
    ['frutos secos', 'nuts'],
    ['pimiento rojo', 'peppers red'],
    ['pimiento verde', 'peppers green'],
    ['carne picada', 'mince'],
    ['harina de maiz', 'cornmeal'],
    ['romero', 'rosemary'],
    ['perejil', 'parsley'],
    ['albahaca', 'basil'],
    ['tomillo', 'thyme'],
    ['oregano', 'oregano'],
    ['cilantro', 'coriander'],
    ['menta', 'mint'],
    ['hierbabuena', 'mint'],
    ['eneldo', 'dill'],
    ['salvia', 'sage'],
    ['laurel', 'bay'],
    ['jengibre', 'ginger'],
    ['ajo', 'garlic'],
    ['cebolla', 'onions'],
    ['tomate', 'tomatoes'],
    ['tomates', 'tomatoes'],
    ['patata', 'potatoes'],
    ['patatas', 'potatoes'],
    ['boniato', 'sweet potato'],
    ['batata', 'sweet potato'],
    ['yuca', 'cassava'],
    ['mandioca', 'cassava'],
    ['platano macho', 'plantain'],
    ['zanahoria', 'carrots'],
    ['zanahorias', 'carrots'],
    ['espinacas', 'spinach'],
    ['brocoli', 'broccoli'],
    ['coliflor', 'cauliflower'],
    ['calabacin', 'courgette'],
    ['berenjena', 'aubergine'],
    ['pepino', 'cucumber'],
    ['lechuga', 'lettuce'],
    ['champinones', 'mushrooms'],
    ['setas', 'mushrooms'],
    ['pimiento', 'peppers'],
    ['guisantes', 'peas'],
    ['judias verdes', 'beans green'],
    ['garbanzos', 'chick peas'],
    ['lentejas', 'lentils'],
    ['alubias', 'beans'],
    ['judias', 'beans'],
    ['frijoles', 'beans'],
    ['caraotas', 'beans'],
    ['arroz', 'rice'],
    ['avena', 'oats'],
    ['harina', 'flour'],
    ['pasta', 'pasta'],
    ['pollo', 'chicken'],
    ['pavo', 'turkey'],
    ['ternera', 'beef'],
    ['vaca', 'beef'],
    ['cerdo', 'pork'],
    ['cordero', 'lamb'],
    ['pechuga', 'breast'],
    ['muslo', 'thigh'],
    ['salmon', 'salmon'],
    ['atun', 'tuna'],
    ['bacalao', 'cod'],
    ['merluza', 'hake'],
    ['caballa', 'mackerel'],
    ['sardinas', 'sardines'],
    ['gambas', 'prawns'],
    ['langostinos', 'prawns'],
    ['huevo', 'egg'],
    ['huevos', 'eggs'],
    ['leche', 'milk'],
    ['yogur', 'yogurt'],
    ['queso', 'cheese'],
    ['mantequilla', 'butter'],
    ['aceite', 'oil'],
    ['oliva', 'olive'],
    ['almendras', 'almonds'],
    ['nueces', 'walnuts'],
    ['anacardos', 'cashew'],
    ['avellanas', 'hazelnuts'],
    ['pistachos', 'pistachio'],
    ['cacahuetes', 'peanuts'],
    ['manzana', 'apples'],
    ['platano', 'bananas'],
    ['naranja', 'oranges'],
    ['fresas', 'strawberries'],
    ['uvas', 'grapes'],
    ['pina', 'pineapple'],
    ['aguacate', 'avocado'],
    ['limon', 'lemons'],
    ['pasas', 'raisins'],
    ['datiles', 'dates'],
    ['miel', 'honey'],
    ['azucar', 'sugar'],
    ['fresco', 'fresh'],
    ['fresca', 'fresh'],
    ['seco', 'dried'],
    ['seca', 'dried'],
    ['secas', 'dried'],
    ['secos', 'dried'],
    ['cocido', 'boiled'],
    ['cocida', 'boiled'],
    ['cocidas', 'boiled'],
    ['cocidos', 'boiled'],
    ['crudo', 'raw'],
    ['cruda', 'raw'],
    ['congelado', 'frozen'],
    ['congelada', 'frozen'],
    ['mixtos', 'mixed'],
    ['variados', 'mixed'],
    ['negras', 'black'],
    ['negros', 'black'],
    ['rojas', 'red'],
    ['rojo', 'red'],
];

/** One word as it is compared: no plural "s" ("nuts" and "nut" alike). */
function stem(word: string): string {
    if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
    if (word.length > 4 && word.endsWith('oes')) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
    return word;
}

const SPANISH_TO_ENGLISH = new Map(SPANISH);
/** One pass over the text; phrases come first in SPANISH, so they win over their single words. */
const SPANISH_WORDS = new RegExp(` (${SPANISH.map(([es]) => es).join('|')})(?= )`, 'g');

/**
 * The words of a name that can tell foods apart: no amounts ("250g"), no
 * filler. With `fromSpanish`, common Spanish words become CoFID's English ones.
 */
export function foodWords(name: string, fromSpanish = true): string[] {
    let text = ` ${normalizeForSearch(name).replace(/[^a-z]+/g, ' ')} `;
    if (fromSpanish) text = text.replace(SPANISH_WORDS, (_, es: string) => ` ${SPANISH_TO_ENGLISH.get(es)}`);
    return text
        .split(' ')
        .filter((w) => w.length > 1 && !STOP.has(w) && !/^(g|kg|ml|l|x)$/.test(w))
        .map(stem);
}

const sameWord = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));

/** Dishes made at home or bought cooked: rarely what a scanned pack is. */
const DISH = /\b(homemade|takeaway|with)\b/i;

/** A food's name read once, so each search only compares words. */
export type PreparedName = { words: string[]; length: number; dish: boolean };

/** Food names are read as they are: only the query is turned from Spanish. */
export function prepareName(name: string): PreparedName {
    return { words: foodWords(name, false), length: name.length, dish: DISH.test(name) };
}

/**
 * How well a generic food's name fits the query words: 0 when it has none of
 * them; otherwise more the more query words it has, more when the food itself
 * is one of them (CoFID's first word, or the next one after "Beans"), and
 * more the fewer of its own words are left unexplained. Dishes count less;
 * "fresh" and "raw" win ties, since a pack is usually as sold.
 */
export function matchScore(queryWords: string[], food: PreparedName): number {
    const { words } = food;
    if (!words.length || !queryWords.length) return 0;
    const found = queryWords.filter((q) => words.some((w) => sameWord(q, w))).length;
    if (!found) return 0;
    const heads = words[0] === 'bean' && words.length > 1 ? [words[0], words[1]] : [words[0]];
    const head = queryWords.some((q) => heads.some((h) => sameWord(q, h))) ? 1 : 0;
    const explained = words.filter((w) => queryWords.some((q) => sameWord(q, w))).length;
    const asSold = words.includes('fresh') || words.includes('raw') ? 0.01 : 0;
    return 2 * found + head + explained / words.length - (food.dish ? 2 : 0) + asSold;
}

/**
 * The best `limit` items for a name, best first; ties go to the shorter name.
 * An item may have several names (Spanish and English): its best one counts.
 */
export function bestMatches<T>(query: string, items: readonly T[], namesOf: (item: T) => readonly PreparedName[], limit = 3): T[] {
    const q = foodWords(query);
    if (!q.length) return [];
    const scored: { item: T; score: number; length: number }[] = [];
    for (const item of items) {
        let score = 0;
        let length = Infinity;
        for (const n of namesOf(item)) {
            const s = matchScore(q, n);
            if (s > score || (s === score && n.length < length)) [score, length] = [s, n.length];
        }
        if (score > 0) scored.push({ item, score, length });
    }
    return scored
        .sort((a, b) => b.score - a.score || a.length - b.length)
        .slice(0, limit)
        .map((m) => m.item);
}
