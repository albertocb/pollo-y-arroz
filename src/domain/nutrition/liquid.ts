import { formatNumber } from '../common/numbers';
import { normalizeForSearch } from '../common/text';

/**
 * Foods measured by volume. Everything is kept in grams and per 100 g, like
 * any other food, plus the density (g/ml) that was used to get there. The same
 * density turns the label's 100 ml into grams and the ml drunk into grams, so
 * it cancels out: measuring by volume is exact however rough the density is.
 * It only matters when a product labelled per 100 ml is weighed.
 * Densities and sources: docs/EVIDENCIA.md §8.
 */

export type AmountUnit = 'g' | 'ml';
/** How a pack states its contents. Litres, not ml: it is what bottles are bought by (Alberto, 2026-12-25). */
export type PackUnit = 'g' | 'L';
type Macros = { protein: number; carbs: number; fat: number };

/** More than this is ml typed as litres ("1136"). */
export const MAX_PACK_LITRES = 20;
/** Densest syrup sold by volume: more macros than this in 100 ml is a typo. */
export const MAX_MACROS_PER_100_ML = 140;

export const ICE_CREAM = /\b(ice cream|gelato|helado)\b/;

/** First match wins, on the name in lower case and without accents. */
const DENSITIES: readonly [RegExp, number][] = [
    [ICE_CREAM, 0.56],
    [/\b(condensed milk|leche condensada)\b/, 1.29],
    [/\b(evaporated milk|leche evaporada)\b/, 1.07],
    [/\b(coconut milk|leche de coco)\b/, 1.01],
    [/\b(double cream)\b/, 0.94],
    [/\b(oil|aceite)\b/, 0.92],
    [/\b(syrup|sirope|jarabe)\b/, 1.33],
    [/\b(milk|leche|oat drink|soya drink|soy drink|bebida de (avena|soja))\b/, 1.03],
    [/\b(juice|zumo)\b/, 1.05],
    [/\b(vodka|gin|ginebra|rum|ron|whisky|whiskey|brandy)\b/, 0.95],
];
const WATER = 1;
/** Of what is sold by volume, only oils have this much fat: found even when the name is just a brand. */
const OIL_FAT = 80;

/** Typical density in g/ml, from the product's name and the values on its label. */
export function estimateDensity(name: string, label: Macros, perMl: boolean): number {
    const clean = normalizeForSearch(name);
    const typical = label.fat >= OIL_FAT ? 0.92 : (DENSITIES.find(([words]) => words.test(clean))?.[1] ?? WATER);
    // 100 ml cannot weigh less than the protein, carbohydrate and fat in it.
    return perMl ? Math.max(typical, (label.protein + label.carbs + label.fat) / 100) : typical;
}

/** A label value per 100 ml, per 100 g. */
export const per100gFromMl = (value: number, density: number) => value / density;

/** A stored value as the label gives it: per 100 ml for what is measured by volume. To one decimal. */
export const labelValue = (per100g: number, density: number | null | undefined) => Math.round(per100g * (density ?? 1) * 10) / 10;

export const defaultUnit = (density: number | null | undefined): AmountUnit => (density ? 'ml' : 'g');

export function toGrams(amount: number, unit: AmountUnit, density: number | null | undefined): number {
    return unit === 'ml' && density ? amount * density : amount;
}

function inUnit(grams: number, unit: AmountUnit, density: number | null | undefined): number {
    // By weight as it was typed; by volume it went through the density, which leaves decimals.
    if (!density) return grams;
    return Math.round((unit === 'ml' ? grams / density : grams) * 10) / 10;
}

/** "200 ml" for what is measured by volume, "150 g" for the rest. */
export function amountLabel(grams: number, density?: number | null): string {
    const unit = defaultUnit(density);
    return `${formatNumber(inUnit(grams, unit, density))} ${unit}`;
}

/** An amount in grams, ready to be edited in a text box in that unit. */
export function amountText(grams: number, unit: AmountUnit, density?: number | null): string {
    return String(inUnit(grams, unit, density)).replace('.', ',');
}

/** Millilitres in the litres typed; null when it cannot be a pack. */
export function packMl(litres: number | null): number | null {
    return litres != null && litres > 0 && litres <= MAX_PACK_LITRES ? Math.round(litres * 1000) : null;
}

export const litresText = (ml: number) => String(ml / 1000).replace('.', ',');
