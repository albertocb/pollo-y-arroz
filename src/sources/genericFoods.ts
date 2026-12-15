/**
 * Bundled generic foods, per 100 g, with their state.
 *
 * Values from USDA FoodData Central, SR Legacy (public domain), rounded; the
 * English name is the closest SR Legacy description. Labels in the EU may
 * differ by ±20 % (docs/EVIDENCIA.md §5), so these are good enough for
 * home-cooked food and a barcode beats them for packaged food.
 *
 * Keys are stable: they let an update correct a value without duplicating the food.
 */
import type { Language } from '../i18n';

export type FoodState = 'raw' | 'cooked' | 'ready';

export type GenericFood = {
    key: string;
    name: Record<Language, string>;
    state: FoodState;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
};

export const GENERIC_SOURCE = 'USDA FoodData Central (SR Legacy)';

const f = (key: string, es: string, en: string, state: FoodState, kcal: number, protein: number, carbs: number, fat: number, fiber = 0): GenericFood => ({
    key,
    name: { es, en },
    state,
    kcal,
    protein,
    carbs,
    fat,
    fiber,
});

export const GENERIC_FOODS: GenericFood[] = [
    // Meat, fish and eggs
    f('chicken_breast_raw', 'Pechuga de pollo', 'Chicken breast', 'raw', 120, 22.5, 0, 2.6),
    f('chicken_breast_roasted', 'Pechuga de pollo a la plancha', 'Chicken breast, grilled', 'cooked', 165, 31, 0, 3.6),
    f('chicken_thigh_raw', 'Muslo de pollo sin piel', 'Chicken thigh, skinless', 'raw', 121, 19.7, 0, 4.1),
    f('turkey_breast_raw', 'Pechuga de pavo', 'Turkey breast', 'raw', 114, 23.7, 0.1, 1.5),
    f('beef_mince_5_raw', 'Carne picada de ternera 5 % grasa', 'Ground beef, 95 % lean', 'raw', 137, 21.4, 0, 5),
    f('beef_mince_20_raw', 'Carne picada de ternera 20 % grasa', 'Ground beef, 80 % lean', 'raw', 254, 17.2, 0, 20),
    f('pork_tenderloin_raw', 'Solomillo de cerdo', 'Pork tenderloin', 'raw', 120, 21, 0, 3.5),
    f('salmon_raw', 'Salmón', 'Atlantic salmon, farmed', 'raw', 208, 20.4, 0, 13.4),
    f('cod_raw', 'Bacalao fresco', 'Atlantic cod', 'raw', 82, 17.8, 0, 0.7),
    f('shrimp_raw', 'Gambas peladas', 'Shrimp', 'raw', 85, 20.1, 0, 0.5),
    f('tuna_canned_water', 'Atún al natural, escurrido', 'Light tuna, canned in water, drained', 'ready', 116, 25.5, 0, 0.8),
    f('egg_raw', 'Huevo', 'Egg, whole', 'raw', 143, 12.6, 0.7, 9.5),
    f('egg_white_raw', 'Clara de huevo', 'Egg white', 'raw', 52, 10.9, 0.7, 0.2),
    // Cereals, tubers and legumes
    f('rice_white_raw', 'Arroz blanco', 'White rice', 'raw', 365, 7.1, 80, 0.7, 1.3),
    f('rice_white_cooked', 'Arroz blanco cocido', 'White rice, cooked', 'cooked', 130, 2.7, 28.2, 0.3, 0.4),
    f('rice_brown_raw', 'Arroz integral', 'Brown rice', 'raw', 370, 7.9, 77.2, 2.9, 3.5),
    f('pasta_raw', 'Pasta seca', 'Pasta, dry', 'raw', 371, 13, 74.7, 1.5, 3.2),
    f('pasta_cooked', 'Pasta cocida', 'Pasta, cooked', 'cooked', 158, 5.8, 30.9, 0.9, 1.8),
    f('oats', 'Copos de avena', 'Oats', 'raw', 389, 16.9, 66.3, 6.9, 10.6),
    f('bread_white', 'Pan blanco', 'White bread', 'ready', 266, 7.6, 50.6, 3.3, 2.4),
    f('bread_wholewheat', 'Pan integral', 'Whole-wheat bread', 'ready', 252, 12.5, 42.7, 3.5, 6),
    f('potato_raw', 'Patata', 'Potato, flesh and skin', 'raw', 77, 2.1, 17.5, 0.1, 2.1),
    f('sweet_potato_raw', 'Boniato', 'Sweet potato', 'raw', 86, 1.6, 20.1, 0.1, 3),
    f('lentils_raw', 'Lentejas', 'Lentils', 'raw', 353, 25.8, 60.1, 1.1, 10.7),
    f('lentils_cooked', 'Lentejas cocidas', 'Lentils, boiled', 'cooked', 116, 9, 20.1, 0.4, 7.9),
    f('chickpeas_raw', 'Garbanzos', 'Chickpeas', 'raw', 378, 20.5, 63, 6, 12.2),
    f('chickpeas_cooked', 'Garbanzos cocidos', 'Chickpeas, boiled', 'cooked', 164, 8.9, 27.4, 2.6, 7.6),
    // Vegetables and fruit
    f('broccoli_raw', 'Brócoli', 'Broccoli', 'raw', 34, 2.8, 6.6, 0.4, 2.6),
    f('tomato_raw', 'Tomate', 'Tomato', 'raw', 18, 0.9, 3.9, 0.2, 1.2),
    f('onion_raw', 'Cebolla', 'Onion', 'raw', 40, 1.1, 9.3, 0.1, 1.7),
    f('red_pepper_raw', 'Pimiento rojo', 'Red sweet pepper', 'raw', 31, 1, 6, 0.3, 2.1),
    f('spinach_raw', 'Espinacas', 'Spinach', 'raw', 23, 2.9, 3.6, 0.4, 2.2),
    f('lettuce_raw', 'Lechuga romana', 'Romaine lettuce', 'raw', 17, 1.2, 3.3, 0.3, 2.1),
    f('carrot_raw', 'Zanahoria', 'Carrot', 'raw', 41, 0.9, 9.6, 0.2, 2.8),
    f('zucchini_raw', 'Calabacín', 'Zucchini', 'raw', 17, 1.2, 3.1, 0.3, 1),
    f('avocado', 'Aguacate', 'Avocado', 'raw', 160, 2, 8.5, 14.7, 6.7),
    f('banana', 'Plátano', 'Banana', 'raw', 89, 1.1, 22.8, 0.3, 2.6),
    f('apple', 'Manzana', 'Apple, with skin', 'raw', 52, 0.3, 13.8, 0.2, 2.4),
    f('orange', 'Naranja', 'Orange', 'raw', 47, 0.9, 11.8, 0.1, 2.4),
    // Dairy
    f('milk_whole', 'Leche entera', 'Whole milk', 'ready', 61, 3.2, 4.8, 3.3),
    f('milk_semi', 'Leche semidesnatada', 'Reduced-fat milk (2 %)', 'ready', 50, 3.3, 4.8, 2),
    f('milk_skimmed', 'Leche desnatada', 'Skimmed milk', 'ready', 34, 3.4, 5, 0.1),
    f('yogurt_plain', 'Yogur natural', 'Plain yogurt, whole milk', 'ready', 61, 3.5, 4.7, 3.3),
    f('greek_yogurt_0', 'Yogur griego desnatado', 'Greek yogurt, plain, nonfat', 'ready', 59, 10.2, 3.6, 0.4),
    f('cottage_cheese', 'Queso cottage', 'Cottage cheese, 2 % fat', 'ready', 81, 10.5, 4.8, 2.3),
    f('cheese_cured', 'Queso curado', 'Cheddar cheese', 'ready', 403, 24.9, 1.3, 33.1),
    // Fats, nuts and sweets
    f('olive_oil', 'Aceite de oliva', 'Olive oil', 'ready', 884, 0, 0, 100),
    f('butter', 'Mantequilla', 'Butter', 'ready', 717, 0.9, 0.1, 81.1),
    f('almonds', 'Almendras', 'Almonds', 'ready', 579, 21.2, 21.6, 49.9, 12.5),
    f('walnuts', 'Nueces', 'Walnuts', 'ready', 654, 15.2, 13.7, 65.2, 6.7),
    f('peanut_butter', 'Crema de cacahuete', 'Peanut butter, smooth', 'ready', 588, 25.1, 19.6, 50.4, 6),
    f('sugar', 'Azúcar', 'Sugar', 'ready', 387, 0, 100, 0),
    f('honey', 'Miel', 'Honey', 'ready', 304, 0.3, 82.4, 0, 0.2),
    // Drinks: alcohol (7 kcal/g) is in the kcal but in no macro
    f('beer', 'Cerveza', 'Beer, regular', 'ready', 43, 0.5, 3.6, 0),
    f('red_wine', 'Vino tinto', 'Red wine', 'ready', 85, 0.1, 2.6, 0),
];
