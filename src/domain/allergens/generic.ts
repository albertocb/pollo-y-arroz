import type { GenericFacts } from './allergens';

/**
 * What the bundled foods (sources/genericFoods.ts) have by nature, checked by
 * hand one by one. A new generic food must be added here: a test asks for it,
 * and until then it reads as "unconfirmed".
 */
const natural = (...contains: GenericFacts['contains']): GenericFacts => ({ contains, rest: 'natural' });
/** Made of several ingredients: what else it has depends on the brand. */
const made = (...contains: GenericFacts['contains']): GenericFacts => ({ contains, rest: 'unconfirmed' });

export const GENERIC_ALLERGENS: Readonly<Record<string, GenericFacts>> = {
    // Meat, fish and eggs
    chicken_breast_raw: natural(),
    chicken_breast_roasted: natural(),
    chicken_thigh_raw: natural(),
    turkey_breast_raw: natural(),
    // Packed mince may carry cereals or sulphites (burger meat).
    beef_mince_5_raw: { contains: [], rest: 'natural', unconfirmed: ['gluten', 'soybeans', 'sulphites'] },
    beef_mince_20_raw: { contains: [], rest: 'natural', unconfirmed: ['gluten', 'soybeans', 'sulphites'] },
    pork_tenderloin_raw: natural(),
    salmon_raw: natural('fish'),
    cod_raw: { contains: ['fish'], rest: 'natural', unconfirmed: ['sulphites'] },
    // Sulphites are often used to keep prawns from darkening.
    shrimp_raw: { contains: ['crustaceans'], rest: 'natural', unconfirmed: ['sulphites', 'molluscs', 'fish'] },
    tuna_canned_water: made('fish'),
    egg_raw: natural('eggs'),
    egg_white_raw: natural('eggs'),
    chorizo: made(),
    // Cereals, tubers and legumes
    rice_white_raw: natural(),
    rice_white_cooked: natural(),
    rice_brown_raw: natural(),
    pasta_raw: made('gluten'),
    pasta_cooked: made('gluten'),
    oats: { contains: ['gluten'], rest: 'natural' },
    bread_white: made('gluten'),
    bread_wholewheat: made('gluten'),
    potato_raw: natural(),
    sweet_potato_raw: natural(),
    // Lentils are grown and sorted next to wheat and barley.
    lentils_raw: { contains: [], rest: 'natural', unconfirmed: ['gluten'] },
    lentils_cooked: { contains: [], rest: 'natural', unconfirmed: ['gluten', 'sulphites'] },
    chickpeas_raw: { contains: [], rest: 'natural', unconfirmed: ['gluten'] },
    chickpeas_cooked: { contains: [], rest: 'natural', unconfirmed: ['gluten', 'sulphites'] },
    black_beans_raw: { contains: [], rest: 'natural', unconfirmed: ['gluten'] },
    black_beans_cooked: { contains: [], rest: 'natural', unconfirmed: ['gluten', 'sulphites'] },
    // Vegetables and fruit
    broccoli_raw: natural(),
    tomato_raw: natural(),
    onion_raw: natural(),
    red_pepper_raw: natural(),
    spinach_raw: natural(),
    lettuce_raw: natural(),
    carrot_raw: natural(),
    zucchini_raw: natural(),
    avocado: natural(),
    banana: natural(),
    apple: natural(),
    orange: natural(),
    mango: natural(),
    watermelon: natural(),
    // Bottled lemon juice is usually kept with sulphites.
    lemon_juice: { contains: [], rest: 'natural', unconfirmed: ['sulphites'] },
    // Dairy
    milk_whole: natural('milk'),
    milk_semi: natural('milk'),
    milk_skimmed: natural('milk'),
    yogurt_plain: natural('milk'),
    greek_yogurt_0: natural('milk'),
    cottage_cheese: made('milk'),
    // Some cured cheeses use egg lysozyme.
    cheese_cured: { contains: ['milk'], rest: 'natural', unconfirmed: ['eggs'] },
    // Fats, nuts and sweets
    olive_oil: natural(),
    butter: natural('milk'),
    almonds: { contains: ['nuts'], rest: 'natural', unconfirmed: ['peanuts', 'sesame'] },
    walnuts: { contains: ['nuts'], rest: 'natural', unconfirmed: ['peanuts', 'sesame'] },
    peanut_butter: made('peanuts'),
    sugar: natural(),
    honey: natural(),
    // Drinks
    beer: made('gluten'),
    // Wine has more than 10 mg/l of sulphites nearly always, and may be fined with egg or milk.
    red_wine: { contains: ['sulphites'], rest: 'natural', unconfirmed: ['eggs', 'milk'] },
};
