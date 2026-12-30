/**
 * The brand palette: the only file with raw colours.
 *
 * "Azafrán · rellenos suaves", chosen by Alberto on 2026-12-15: soft tones for
 * large fills; the dark saffron and olive only for text, figures, icons and
 * thin strokes, never as a large fill. The dark mode values are derived from
 * it (the mockups only covered light).
 */
export const palette = {
    // Light neutrals
    background: '#FBF7EF',
    surface: '#FFFFFF',
    line: '#EDE3D3',
    ink: '#2B2118',
    muted: '#6B5E50',
    placeholder: '#B3A594', // hint text in empty fields: clearly lighter than typed text

    scrim: 'rgba(43, 33, 24, 0.45)', // veil behind dialogs: the ink, see-through

    // Saffron
    saffron: '#E0A21B', // borders and selection only
    saffronFill: '#F2C662', // hero card, main buttons, FAB, selected chip (text: ink)
    saffronSoft: '#FBEBC4',
    saffronText: '#8C6000',

    // Olive: on target
    oliveFill: '#B8C48C',
    oliveSoft: '#E6EAD3',
    oliveText: '#5E6B2F',

    // Sage: fibre bar, soft like the other macro bars and apart from protein's olive
    sageFill: '#A9C2A0',
    sageSoft: '#E3ECDF',

    // Over target
    overFill: '#EBA68D',
    overText: '#B4472B',

    // Accent (coral)
    accentFill: '#EFB49E',
    accentText: '#C65D3B',
    accentSoft: '#FAE3DA',

    // Allergen drawings only: a fish is not green, and a nut is darker than its cap
    fishFill: '#A8C8D8',
    nutFill: '#B57A4E',

    // The recipe sheet only: a kitchen notebook, the same in dark mode because it is paper
    paper: '#FCFDFF',
    paperGrid: '#E3EAF5',
    paperMargin: '#E58A8A',
    paperInk: '#1D2F6F',
    paperRed: '#B3261E',
    paperPhoto: '#FFFFFF',
    markerYellow: '#FFE98A',
    markerPink: '#FFC9D6',
    markerGreen: '#C9EFB8',
    markerBlue: '#BFE3FF',
    markerLilac: '#DDD0FF',
    markerOrange: '#FFD6A8',

    // Dark mode (derived: warm brown, not black)
    darkBackground: '#1E1813',
    darkSurface: '#2A221B',
    darkLine: '#3D3229',
    darkControlLine: '#7D6E5F', // field and button outlines: 3:1 against the dark surfaces
    darkInk: '#F6EEE2',
    darkMuted: '#BCAD9B',
    darkPlaceholder: '#7D6E5F',
    darkSaffronSoft: '#4A3A1A',
    darkOliveSoft: '#3A3F27',
    darkAccentSoft: '#4A2F25',
    darkSageSoft: '#2F3A2C',
    darkNeutralFill: '#4A3E33', // apart from the dark surfaces, under light ink
    darkScrim: 'rgba(10, 7, 5, 0.65)',
} as const;
