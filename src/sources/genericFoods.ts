/**
 * Bundled generic foods, per 100 g, with their state.
 *
 * Sources, in order of preference (docs/EVIDENCIA.md §8, decided by Alberto
 * on 2026-12-15): Spanish (BEDCA/AESAN), then British (CoFID), then the US
 * (USDA) as a third option.
 * - BEDCA is not bundled yet: its terms ask for AESAN's written permission
 *   for use in an app.
 * - CoFID 2021 (McCance and Widdowson's, Open Government Licence v3.0).
 * - USDA FoodData Central, SR Legacy (public domain), only where CoFID has no
 *   matching food or lacks a value the app needs.
 *
 * Every value is expressed the way EU labels are (Regulation 1169/2011), so
 * generic foods and scanned packs add up alike: carbohydrates by weight and
 * without fibre, and energy as 4 kcal/g protein and carbohydrate, 9 fat,
 * 2 fibre and 7 alcohol. CoFID gives carbohydrates as monosaccharide
 * equivalents, so they were turned back into weight (starch ÷ 1.10,
 * disaccharides ÷ 1.05); USDA counts fibre in carbohydrates, so it was
 * taken out. Labels may still differ by ±20 % (docs/EVIDENCIA.md §5).
 *
 * Keys are stable: they let an update correct a value without duplicating the food.
 */
import type { Language } from '../i18n';

export type FoodState = 'raw' | 'cooked' | 'ready';

export type GenericSource = 'bedca' | 'cofid' | 'usda';

/** The order in which sources are preferred when more than one has the food. */
export const SOURCE_PRIORITY: GenericSource[] = ['bedca', 'cofid', 'usda'];

/** How each source is named to the user, next to the food. */
export const SOURCE_NAMES: Record<GenericSource, string> = {
    bedca: 'BEDCA (AESAN, España)',
    cofid: 'CoFID 2021 (Reino Unido)',
    usda: 'USDA FoodData Central (EE. UU.)',
};

export type GenericFood = {
    key: string;
    name: Record<Language, string>;
    state: FoodState;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    source: GenericSource;
    /** The food's code in its source (CoFID "Food Code"), to trace each value back. */
    ref: string | null;
};

/** A food from CoFID 2021, with its food code. */
const c = (key: string, ref: string, es: string, en: string, state: FoodState, kcal: number, protein: number, carbs: number, fat: number, fiber = 0): GenericFood => ({
    key,
    name: { es, en },
    state,
    kcal,
    protein,
    carbs,
    fat,
    fiber,
    source: 'cofid',
    ref,
});

/** A food from USDA SR Legacy, for what CoFID lacks. */
const u = (key: string, es: string, en: string, state: FoodState, kcal: number, protein: number, carbs: number, fat: number, fiber = 0): GenericFood => ({
    key,
    name: { es, en },
    state,
    kcal,
    protein,
    carbs,
    fat,
    fiber,
    source: 'usda',
    ref: null,
});

export const GENERIC_FOODS: GenericFood[] = [
    // Meat, fish and eggs
    c('chicken_breast_raw', '18-290', 'Pechuga de pollo', 'Chicken breast', 'raw', 106, 24, 0, 1.1, 0),
    c('chicken_breast_roasted', '18-323', 'Pechuga de pollo a la plancha', 'Chicken breast, grilled', 'cooked', 148, 32, 0, 2.2, 0),
    c('chicken_thigh_raw', '18-289', 'Muslo de pollo sin piel', 'Chicken dark meat, skinless', 'raw', 109, 20.9, 0, 2.8, 0),
    c('turkey_breast_raw', '18-349', 'Pechuga de pavo', 'Turkey breast', 'raw', 105, 24.4, 0, 0.8, 0),
    c('beef_mince_5_raw', '18-508', 'Carne picada de ternera extra magra (~4 % grasa)', 'Beef mince, extra lean (~4 % fat)', 'raw', 125, 21.9, 0, 4.2, 0),
    c('beef_mince_20_raw', '18-469', 'Carne picada de ternera normal (~16 % grasa)', 'Beef mince (~16 % fat)', 'raw', 225, 19.7, 0, 16.2, 0),
    c('pork_tenderloin_raw', '18-510', 'Solomillo de cerdo', 'Pork tenderloin', 'raw', 96, 22.8, 0, 0.5, 0),
    c('salmon_raw', '16-356', 'Salmón', 'Salmon, farmed', 'raw', 217, 20.4, 0, 15, 0.2),
    c('cod_raw', '16-372', 'Bacalao fresco', 'Cod', 'raw', 75, 17.5, 0, 0.6, 0),
    c('shrimp_raw', '16-387', 'Langostinos pelados', 'King prawns', 'raw', 77, 17.6, 0, 0.7, 0),
    c('tuna_canned_water', '16-416', 'Atún al natural, escurrido', 'Tuna, canned in brine, drained', 'ready', 109, 24.9, 0, 1, 0),
    c('egg_raw', '12-937', 'Huevo', 'Egg, whole', 'raw', 131, 12.6, 0, 9, 0),
    c('egg_white_raw', '12-938', 'Clara de huevo', 'Egg white', 'raw', 43, 10.8, 0, 0, 0),
    c('chorizo', '19-516', 'Chorizo', 'Chorizo', 'ready', 397, 24, 2.2, 32.2, 1),
    // Cereals, tubers and legumes
    c('rice_white_raw', '11-861', 'Arroz blanco', 'White rice', 'raw', 347, 6.7, 77.3, 1, 1.1),
    c('rice_white_cooked', '11-862', 'Arroz blanco cocido', 'White rice, cooked', 'cooked', 129, 2.8, 28.3, 0.4, 0.5),
    c('rice_brown_raw', '11-868', 'Arroz integral', 'Brown rice', 'raw', 330, 7.7, 70, 1.5, 3),
    u('pasta_raw', 'Pasta seca', 'Pasta, dry', 'raw', 371, 13, 71.5, 1.5, 3.2),
    c('pasta_cooked', '11-1129', 'Pasta cocida', 'Pasta, cooked', 'cooked', 170, 5.5, 33.9, 0.8, 2.5),
    c('oats', '11-788', 'Copos de avena', 'Oats', 'raw', 389, 10.9, 64.3, 8.1, 7.8),
    c('bread_white', '11-1145', 'Pan blanco', 'White bread', 'ready', 237, 8.7, 44.5, 2.1, 2.9),
    c('bread_wholewheat', '11-981', 'Pan integral', 'Whole-wheat bread', 'ready', 228, 9.4, 38.4, 2.5, 7),
    c('potato_raw', '13-489', 'Patata', 'Potato', 'raw', 84, 1.9, 17.9, 0.1, 2),
    u('sweet_potato_raw', 'Boniato', 'Sweet potato', 'raw', 86, 1.6, 17.1, 0.1, 3),
    u('lentils_raw', 'Lentejas', 'Lentils', 'raw', 353, 25.8, 49.4, 1.1, 10.7),
    c('lentils_cooked', '13-661', 'Lentejas cocidas', 'Lentils, boiled', 'cooked', 105, 7.8, 13.2, 0.7, 7.4),
    u('chickpeas_raw', 'Garbanzos', 'Chickpeas', 'raw', 378, 20.5, 50.8, 6, 12.2),
    c('chickpeas_cooked', '13-662', 'Garbanzos cocidos', 'Chickpeas, boiled', 'cooked', 148, 8.4, 16.7, 3, 10.6),
    // CoFID has no black (turtle) beans: USDA SR Legacy 16014 and 16015, fibre taken out of the carbohydrates.
    u('black_beans_raw', 'Alubias negras (caraotas)', 'Black beans, dried', 'raw', 318, 21.6, 46.9, 1.4, 15.5),
    u('black_beans_cooked', 'Alubias negras (caraotas) cocidas', 'Black beans, boiled', 'cooked', 118, 8.9, 15, 0.5, 8.7),
    // Vegetables and fruit
    c('broccoli_raw', '13-502', 'Brócoli', 'Broccoli', 'raw', 43, 4.3, 3.1, 0.6, 4),
    c('tomato_raw', '13-517', 'Tomate', 'Tomato', 'raw', 17, 0.5, 3, 0.1, 1),
    c('onion_raw', '13-499', 'Cebolla', 'Onion', 'raw', 40, 1, 7.7, 0.1, 2.2),
    c('red_pepper_raw', '13-524', 'Pimiento rojo', 'Red sweet pepper', 'raw', 27, 0.8, 4.3, 0.2, 2.2),
    c('spinach_raw', '13-521', 'Espinacas (brotes tiernos)', 'Baby spinach', 'raw', 19, 2.6, 0.2, 0.6, 1),
    c('lettuce_raw', '13-520', 'Lechuga', 'Lettuce', 'raw', 14, 1.2, 1.4, 0.1, 1.5),
    c('carrot_raw', '13-496', 'Zanahoria', 'Carrot', 'raw', 43, 0.5, 7.3, 0.4, 3.9),
    c('zucchini_raw', '13-627', 'Calabacín', 'Zucchini', 'raw', 17, 1.3, 2.3, 0.2, 0.5),
    c('avocado', '14-386', 'Aguacate', 'Avocado', 'raw', 177, 1.8, 1.7, 17.4, 3.1),
    c('banana', '14-318', 'Plátano', 'Banana', 'raw', 88, 1.2, 20, 0.1, 1.4),
    c('apple', '14-319', 'Manzana', 'Apple, with skin', 'raw', 55, 0.6, 11.5, 0.5, 1.2),
    c('orange', '14-327', 'Naranja', 'Orange', 'raw', 39, 0.8, 8, 0.2, 1.2),
    c('mango', '14-378', 'Mango', 'Mango', 'raw', 52, 0.7, 10.4, 0.6, 1.1),
    u('watermelon', 'Sandía', 'Watermelon', 'raw', 30, 0.6, 7.2, 0.2, 0.4),
    // Most of lemon juice's carbohydrate by difference is citric acid, not sugar: 2.5 g is its sugar.
    u('lemon_juice', 'Zumo de limón', 'Lemon juice', 'ready', 22, 0.4, 2.5, 0.2, 0.3),
    // Dairy
    c('milk_whole', '12-596', 'Leche entera', 'Whole milk', 'ready', 64, 3.4, 4.4, 3.6, 0),
    c('milk_semi', '12-313', 'Leche semidesnatada', 'Semi-skimmed milk', 'ready', 47, 3.5, 4.5, 1.7, 0),
    c('milk_skimmed', '12-307', 'Leche desnatada', 'Skimmed milk', 'ready', 35, 3.5, 4.6, 0.3, 0),
    c('yogurt_plain', '12-184', 'Yogur natural', 'Plain yogurt, whole milk', 'ready', 80, 5.7, 7.6, 3, 0),
    u('greek_yogurt_0', 'Yogur griego desnatado', 'Greek yogurt, plain, nonfat', 'ready', 59, 10.2, 3.6, 0.4, 0),
    c('cottage_cheese', '12-550', 'Queso cottage', 'Cottage cheese, reduced fat', 'ready', 68, 10.6, 3.1, 1.5, 0),
    c('cheese_cured', '12-346', 'Queso curado (tipo cheddar)', 'Cheddar cheese', 'ready', 416, 25.4, 0.1, 34.9, 0),
    // Fats, nuts and sweets
    c('olive_oil', '17-038', 'Aceite de oliva', 'Olive oil', 'ready', 899, 0, 0, 99.9, 0),
    c('butter', '17-685', 'Mantequilla', 'Butter', 'ready', 744, 0.6, 0.6, 82.2, 0),
    c('almonds', '14-896', 'Almendras', 'Almonds', 'ready', 579, 21.2, 5, 49.9, 12.5),
    u('walnuts', 'Nueces', 'Walnuts', 'ready', 654, 15.2, 7, 65.2, 6.7),
    c('peanut_butter', '14-892', 'Crema de cacahuete', 'Peanut butter, smooth', 'ready', 619, 22.8, 12.2, 51.8, 6.6),
    c('sugar', '17-063', 'Azúcar', 'Sugar', 'ready', 400, 0, 100, 0, 0),
    c('honey', '17-050', 'Miel', 'Honey', 'ready', 307, 0.4, 76.4, 0, 0),
    // Drinks: alcohol (7 kcal/g) is in the kcal but in no macro
    u('beer', 'Cerveza', 'Beer, regular', 'ready', 43, 0.5, 3.6, 0, 0),
    c('red_wine', '17-752', 'Vino tinto', 'Red wine', 'ready', 76, 0.1, 0.2, 0, 0),
];
