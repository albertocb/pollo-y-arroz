import { normalizeForSearch } from '../common/text';
import { ALLERGENS, type Allergen } from './allergens';

/**
 * The allergens a food's name points to, in Spanish and English: "British
 * Skimmed Milk" → milk. It only ever makes the app warn more. For a product
 * it is a hint, never a "contains": brands name things as they like. For the
 * foods of CoFID, whose names describe what they are, it is what they contain.
 * A name that gives no hint says nothing.
 */
const WORDS: Readonly<Record<Allergen, string>> = {
    gluten: 'wheat|trigo|barley|cebada|rye|centeno|spelt|espelta|oats?|oatmeal|oatcakes?|avena|semolina|semola|bulgu?r|couscous|cuscus|seitan|malt|malta|bread|breads|breadcrumbs?|breaded|pan|panecillos?|pan rallado|pasta|spaghetti|espaguetis?|macaroni|macarrones|lasagne|lasagna|lasana|noodles?|fideos|biscuits?|galletas?|crackers?|cakes?|cupcakes?|pancakes?|pastry|pasties|pies?|pizzas?|croissants?|cruasan|muffins?|scones?|crumpets?|doughnuts?|donuts?|naan|chapatis?|pitta|muesli|beers?|lager|cerveza|harina|flour|magdalenas?|empanadas?|empanadillas?|bizcocho|tostadas?',
    crustaceans: 'prawns?|shrimps?|crabs?|lobsters?|scampi|crayfish|langoustines?|krill|crustaceans?|gambas?|gambon|gambones|langostinos?|cangrejos?|bogavante|langosta|cigalas?|necoras?|crustaceos?|marisco|seafood',
    eggs: 'eggs?|huevos?|mayonnaise|mayonesa|mayo|omelettes?|meringues?|merengues?|quiches?|alioli|aioli',
    fish: 'fish|fishcakes?|pescados?|salmon|tuna|atun|cod|bacalao|haddock|mackerel|caballa|sardines?|sardinas?|pilchards?|anchovy|anchovies|anchoas?|boquerones|trout|trucha|herrings?|arenques?|kippers?|hake|merluza|plaice|sole|lenguado|halibut|bass|bream|lubina|dorada|turbot|rodaballo|monkfish|swordfish|pez espada|whiting|whitebait|pollock|abadejo|coley|skate|eels?|roe|caviar|taramasalata|surimi|panga|tilapia|perca|marisco|seafood|worcestershire',
    peanuts: 'peanuts?|cacahuetes?|cacahuates?|groundnuts?|satay',
    soybeans: 'soy|soya|soybeans?|soja|tofu|tempeh|edamame|miso|tamari',
    milk: 'milk|milks|milkshakes?|leche|cheese|cheeses|cheesecakes?|cheesy|quesos?|quesitos?|butter|butteroil|buttermilk|mantequilla|cream|creams|creamy|creme|nata|yogh?urts?|yogures|yogur|fromage|custard|natillas|flan|whey|casein|caseina|caseinate|kefir|cheddar|mozzarella|parmesan|parmesano|feta|brie|camembert|stilton|mascarpone|ricotta|quark|skyr|halloumi|gouda|edam|emmental|manchego|requeson|cuajada|paneer|ghee|lactose|lactosa|dairy|lacteos?|latte|ice cream|helados?',
    nuts: 'nuts?|frutos secos|almonds?|almendras?|hazelnuts?|avellanas?|walnuts?|nuez|nueces|cashews?|anacardos?|pistachios?|pistachos?|pecans?|pecanas?|macadamias?|praline|marzipan|mazapan|frangipane|turron|gianduja|nutella|pesto',
    celery: 'celery|celeriac|apio|apionabo',
    mustard: 'mustard|mostaza',
    sesame: 'sesame|sesamo|ajonjoli|tahini|tahina|hummus|houmous|halva',
    sulphites: 'wines?|vino|vinos|sherry|port|cava|champagne|prosecco|vermouth|vermut|sangria|sulphites?|sulfites?|sulfitos',
    lupin: 'lupins?|altramuz|altramuces',
    molluscs: 'mussels?|mejillon|mejillones|oysters?|ostras?|squid|calamari|calamar|calamares|octopus|pulpo|clams?|almejas?|cockles?|berberechos?|whelks?|winkles?|scallops?|vieiras?|cuttlefish|sepia|snails?|caracoles|molluscs?|moluscos?|marisco|seafood',
};

const PLANT = 'coconut|soya?|almond|oat|rice|hazelnut|cashew|nut|hemp|pea|coco|soja|almendras?|avena|arroz|avellanas?';

/** What sounds like an allergen and is another thing, taken off the name first. The plant of a plant milk stays: "almond milk" is almond. */
const NOT_THAT: readonly (readonly [RegExp, string])[] = [
    [new RegExp(`\\b(${PLANT}) (milk|cream|yogh?urt|drink)\\b`, 'g'), '$1'],
    [new RegExp(`\\b(leche|nata|crema|yogur|bebida) de (${PLANT})\\b`, 'g'), '$2'],
    [/\b(peanut|cocoa|nut|almond|cashew|hazelnut|apple|shea) butter\b/g, '$1'],
    [/\b(mantequilla|manteca) de (cacahuetes?|cacao|almendras?|anacardos?|avellanas?)\b/g, '$2'],
    [/\bbutter ?(beans?|nut squash)\b|\bbutternut\b/g, ''],
    [/\bcream crackers?\b/g, 'cracker'],
    [/\bcream of tartar\b|\bcream soda\b|\bmilk thistle\b/g, ''],
    [/\b(pine|tiger|kola) nuts?\b|\bwater chestnuts?\b|\bnuez moscada\b/g, ''],
    [/\b(rice|corn|glass) (noodles?|cakes?|flour|crackers?)\b/g, ''],
    [/\b(harina|fideos|tortitas) de (arroz|maiz|garbanzos?)\b/g, ''],
    [/\b(rice|corn|potato|gram|chickpea|soya?) flour\b/g, '$1'],
    // CoFID turns its names round: "Flour, rice", "Beans, butter".
    [/\bflour (rice|corn|gram|millet|potato|soya)\b/g, '$1'],
    [/\bnoodles rice\b|\bbeans butter\b|\bcustard apples?\b|\bsquash spaghetti\b|\bginger ?nuts?\b|\bport salut\b|\bflour gari cassava flour\b/g, ''],
    [/\bsauce pasta\b|\bpasta sauces?\b/g, 'sauce'],
    [/\bwithout \w+/g, ''],
    [/\b(crab) apples?\b|\boyster mushrooms?\b|\bmushrooms oyster\b|\bwine gums?\b/g, ''],
];

/** "Gluten free", "sin leche": the allergen it names is no longer hinted by the rest of the name. */
const FREE: readonly (readonly [RegExp, Allergen])[] = [
    [/\b(gluten|wheat) free\b|\bsin (gluten|trigo)\b/, 'gluten'],
    [/\b(dairy|milk) free\b|\bsin (leche|lacteos)\b|\bnon dairy\b/, 'milk'],
    [/\begg free\b|\bsin huevo\b/, 'eggs'],
    [/\bnut free\b|\bsin frutos secos\b/, 'nuts'],
];

const PATTERNS = ALLERGENS.map((a) => [a, new RegExp(`\\b(${WORDS[a]})\\b`)] as const);

export function allergensInName(name: string): Allergen[] {
    let text = normalizeForSearch(name).replace(/[^a-z]+/g, ' ').trim();
    const free = FREE.filter(([pattern]) => pattern.test(text)).map(([, allergen]) => allergen);
    for (const [pattern, instead] of NOT_THAT) text = text.replace(pattern, instead);
    return PATTERNS.filter(([a, pattern]) => !free.includes(a) && pattern.test(text)).map(([a]) => a);
}
