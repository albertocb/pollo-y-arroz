/**
 * The brand palette: the only file with raw colours.
 *
 * The palette is not settled yet (Alberto is choosing between warm "kitchen"
 * options). To try another one, change the values here; screens only read the
 * semantic tokens in theme.ts.
 */
export const palette = {
    // Warm neutrals
    cream: '#FBF6EE', // light background (off-white)
    paper: '#FFFFFF', // light cards
    sand: '#EFE6D8', // light borders and quiet surfaces
    charcoal: '#1E1A17', // dark background (warm, not pure black)
    ember: '#2A2420', // dark cards
    bark: '#3A322C', // dark borders
    ink: '#2B2420', // text on light
    inkSoft: '#6B5F55', // secondary text on light
    linen: '#F4EDE4', // text on dark
    linenSoft: '#B9AC9F', // secondary text on dark

    // Brand
    saffron: '#E0A526', // primary (rice, paella)
    saffronDeep: '#B7801A',
    terracotta: '#C8643C', // secondary
    olive: '#6B7F3A', // "on target"
    oliveLight: '#9DB060',

    // Macros: told apart by hue and lightness, also with colour blindness
    protein: '#C8643C',
    carbs: '#E0A526',
    fat: '#5B7FA6',

    // States
    warning: '#D98E04',
    danger: '#B3261E',
    dangerDark: '#F2B8B5',
} as const;
