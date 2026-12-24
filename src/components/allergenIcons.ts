import type { Allergen } from '../domain/allergens/allergens';

/** The theme colours a drawing may use: the outline is always the text colour. */
export type IconFill = 'primaryFill' | 'accentFill' | 'onTargetFill' | 'overFill' | 'fishFill' | 'nutFill' | 'surface' | 'none';
export type IconPath = { d: string; fill: IconFill };

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** One drawing per allergen, on a 48 × 48 canvas, in the same line as the rest of the app. */
export const ALLERGEN_ICONS: Readonly<Record<Allergen, readonly IconPath[]>> = {
    // An ear of wheat
    gluten: [
        { d: 'M24 44V16', fill: 'none' },
        { d: 'M24 16c-4 -4 -4 -8 0 -12c4 4 4 8 0 12Z', fill: 'primaryFill' },
        ...[20, 28, 36].flatMap((y): IconPath[] => [
            { d: `M24 ${y + 2}c0 -6 4 -9 10 -9c0 6 -4 9 -10 9Z`, fill: 'primaryFill' },
            { d: `M24 ${y + 2}c0 -6 -4 -9 -10 -9c0 6 4 9 10 9Z`, fill: 'primaryFill' },
        ]),
    ],
    // A prawn
    crustaceans: [
        { d: 'M34 11C20 7 9 15 9 26c0 9 7 15 17 15c2 0 3 -3 1 -5c-6 -1 -9 -5 -9 -10c0 -6 6 -9 16 -8c4 0 5 -5 0 -7Z', fill: 'accentFill' },
        { d: 'M26 41l9 3l-2 -6l4 -4l-10 2', fill: 'accentFill' },
        { d: 'M19 14l4 6M11 21l8 3M11 32l8 -3M34 11c4 -4 7 -5 10 -5M35 14c4 0 7 1 9 3', fill: 'none' },
        { d: circle(30, 14, 0.8), fill: 'none' },
    ],
    eggs: [
        { d: 'M24 5c8 0 14 13 14 22a14 15 0 0 1 -28 0c0 -9 6 -22 14 -22Z', fill: 'surface' },
        { d: circle(24, 28, 7), fill: 'primaryFill' },
    ],
    fish: [
        { d: 'M5 24c6 -10 20 -14 30 -3l8 -8c1 7 1 15 0 22l-8 -8c-10 11 -24 7 -30 -3Z', fill: 'fishFill' },
        { d: 'M18 16c3 5 3 11 0 16', fill: 'none' },
        { d: circle(12.5, 22.5, 0.9), fill: 'none' },
    ],
    // A peanut in its shell
    peanuts: [
        { d: 'M31 5c8 0 12 8 8 14c-3 5 -7 4 -9 8c-2 5 0 9 -5 13c-7 6 -18 0 -17 -9c1 -7 7 -8 10 -11c3 -4 3 -15 13 -15Z', fill: 'primaryFill' },
        { d: 'M31 12l2 2M27 18l2 2M17 27l2 2M21 32l2 2M14 34l2 2', fill: 'none' },
    ],
    // A soya pod
    soybeans: [
        { d: 'M42 6c2 17 -13 35 -34 35c-5 0 -4 -6 0 -7c14 -4 20 -12 26 -24c2 -4 7 -8 8 -4Z', fill: 'onTargetFill' },
        { d: circle(33, 21, 4), fill: 'surface' },
        { d: circle(26, 29, 4), fill: 'surface' },
        { d: circle(17, 35, 3.4), fill: 'surface' },
    ],
    // A bottle of milk
    milk: [
        { d: 'M19 5h10v8l5 8v19a3 3 0 0 1 -3 3h-14a3 3 0 0 1 -3 -3v-19l5 -8Z', fill: 'surface' },
        { d: 'M14 24c4 -3 7 3 11 0c3 -2 6 -1 9 0', fill: 'none' },
        { d: 'M18 5h12v5h-12Z', fill: 'accentFill' },
        { d: 'M24 29c3 4 4 5 4 7a4 4 0 0 1 -8 0c0 -2 1 -3 4 -7Z', fill: 'surface' },
    ],
    // A hazelnut
    nuts: [
        { d: 'M9 21c0 12 8 20 15 23c7 -3 15 -11 15 -23Z', fill: 'nutFill' },
        { d: 'M24 7c10 0 17 6 18 14c-3 3 -6 3 -9 0c-3 3 -6 3 -9 0c-3 3 -6 3 -9 0c-3 3 -6 3 -9 0c1 -8 8 -14 18 -14Z', fill: 'primaryFill' },
        { d: 'M24 7c0 -2 1 -3 3 -4', fill: 'none' },
    ],
    // A stick of celery with leaves
    celery: [
        { d: 'M14 17c1 10 2 18 4 27h12c2 -9 3 -17 4 -27l-5 0c-1 5 -2 8 -5 8s-4 -3 -5 -8Z', fill: 'onTargetFill' },
        { d: 'M21 25h6v19h-6Z', fill: 'onTargetFill' },
        { d: 'M16 18c-5 2 -9 -1 -8 -5c-3 -3 0 -8 4 -7c2 -3 7 -2 7 2c3 2 2 8 -3 10Z', fill: 'onTargetFill' },
        { d: 'M32 18c5 2 9 -1 8 -5c3 -3 0 -8 -4 -7c-2 -3 -7 -2 -7 2c-3 2 -2 8 3 10Z', fill: 'onTargetFill' },
        { d: 'M24 25c-5 0 -7 -4 -5 -7c-2 -4 1 -7 5 -7s7 3 5 7c2 3 0 7 -5 7Z', fill: 'onTargetFill' },
    ],
    // A jar of mustard
    mustard: [
        { d: 'M12 16h24v24a4 4 0 0 1 -4 4h-16a4 4 0 0 1 -4 -4Z', fill: 'primaryFill' },
        { d: 'M14 9h20v7h-20Z', fill: 'accentFill' },
        { d: 'M12 24h24v11h-24Z', fill: 'surface' },
        { d: circle(19, 29.5, 1.6) + circle(24, 29.5, 1.6) + circle(29, 29.5, 1.6), fill: 'primaryFill' },
        { d: 'M28 9l5 -6', fill: 'none' },
    ],
    // Sesame seeds
    sesame: [
        ...[
            [15, 14],
            [32, 11],
            [24, 25],
            [11, 33],
            [37, 29],
            [26, 41],
        ].map(([x, y], i): IconPath => ({ d: `M${x} ${y - 6}c4 3 5 7 3 10c-1 2 -5 2 -6 0c-2 -3 -1 -7 3 -10Z`, fill: i % 2 ? 'surface' : 'primaryFill' })),
    ],
    // A glass of wine, where most people meet them
    sulphites: [
        { d: 'M14 5h20c2 12 -1 21 -10 21s-12 -9 -10 -21Z', fill: 'surface' },
        { d: 'M13.6 13h20.8c0 8 -3 13 -10.4 13s-10.4 -5 -10.4 -13Z', fill: 'overFill' },
        { d: 'M24 26v16M16 43h16', fill: 'none' },
    ],
    // Lupin seeds: flat and round, with a dimple
    lupin: [
        { d: circle(17, 18, 11), fill: 'primaryFill' },
        { d: circle(31, 31, 12), fill: 'primaryFill' },
        { d: circle(17, 18, 3.5), fill: 'surface' },
        { d: circle(31, 31, 4), fill: 'surface' },
    ],
    // A scallop shell
    molluscs: [
        { d: 'M24 41c-12 -5 -19 -14 -18 -23c1 -4 5 -5 7 -3c0 -5 5 -8 8 -5c1 -4 5 -4 6 0c3 -3 8 0 8 5c2 -2 6 -1 7 3c1 9 -6 18 -18 23Z', fill: 'accentFill' },
        { d: 'M24 41v-28M24 41c-5 -8 -8 -15 -10 -23M24 41c5 -8 8 -15 10 -23M17 41h14', fill: 'none' },
    ],
};
