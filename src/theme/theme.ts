import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { useAppearance } from '../store/appearance';
import { palette as p } from './palette';

export type Theme = {
    dark: boolean;
    colors: {
        background: string;
        surface: string;
        line: string;
        /** Outline of something to tap or type in: fields, quiet buttons, unselected chips. */
        controlLine: string;
        text: string;
        textSecondary: string;
        /** Example text in empty fields. */
        placeholder: string;
        /** Borders and selection outlines. */
        primary: string;
        /** Large saffron fills: hero card, main buttons, FAB. Text on it: onFill. */
        primaryFill: string;
        primarySoft: string;
        primaryText: string;
        onFill: string;
        onTargetFill: string;
        onTargetSoft: string;
        onTargetText: string;
        overFill: string;
        overText: string;
        accentFill: string;
        fishFill: string;
        nutFill: string;
        accentText: string;
        /** Background of a gentle warning card. */
        accentSoft: string;
        /** Fill of the way back in dialogs. */
        neutralFill: string;
        /** Veil over the screen behind a dialog. */
        scrim: string;
        /** Macro bars: fill and track. */
        protein: string;
        proteinTrack: string;
        carbs: string;
        carbsTrack: string;
        fat: string;
        fatTrack: string;
        fiber: string;
        fiberTrack: string;
    };
};

export const lightTheme: Theme = {
    dark: false,
    colors: {
        background: p.background,
        surface: p.surface,
        line: p.line,
        controlLine: p.line,
        text: p.ink,
        textSecondary: p.muted,
        placeholder: p.placeholder,
        primary: p.saffron,
        primaryFill: p.saffronFill,
        primarySoft: p.saffronSoft,
        primaryText: p.saffronText,
        onFill: p.ink,
        onTargetFill: p.oliveFill,
        onTargetSoft: p.oliveSoft,
        onTargetText: p.oliveText,
        overFill: p.overFill,
        overText: p.overText,
        accentFill: p.accentFill,
        fishFill: p.fishFill,
        nutFill: p.nutFill,
        accentText: p.accentText,
        accentSoft: p.accentSoft,
        scrim: p.scrim,
        neutralFill: p.line,
        protein: p.oliveFill,
        proteinTrack: p.oliveSoft,
        carbs: p.saffronFill,
        carbsTrack: p.saffronSoft,
        fat: p.accentFill,
        fatTrack: p.line,
        fiber: p.sageFill,
        fiberTrack: p.sageSoft,
    },
};

export const darkTheme: Theme = {
    dark: true,
    colors: {
        background: p.darkBackground,
        surface: p.darkSurface,
        line: p.darkLine,
        controlLine: p.darkControlLine,
        text: p.darkInk,
        textSecondary: p.darkMuted,
        placeholder: p.darkPlaceholder,
        primary: p.saffron,
        primaryFill: p.saffronFill,
        primarySoft: p.darkSaffronSoft,
        primaryText: p.saffronFill,
        onFill: p.ink,
        onTargetFill: p.oliveFill,
        onTargetSoft: p.darkOliveSoft,
        onTargetText: p.oliveFill,
        overFill: p.overFill,
        overText: p.overFill,
        accentFill: p.accentFill,
        fishFill: p.fishFill,
        nutFill: p.nutFill,
        accentText: p.accentFill,
        accentSoft: p.darkAccentSoft,
        scrim: p.darkScrim,
        neutralFill: p.darkNeutralFill,
        protein: p.oliveFill,
        proteinTrack: p.darkOliveSoft,
        carbs: p.saffronFill,
        carbsTrack: p.darkSaffronSoft,
        fat: p.accentFill,
        fatTrack: p.darkAccentSoft,
        fiber: p.sageFill,
        fiberTrack: p.darkSageSoft,
    },
};

export const spacing = { xs: 4, s: 8, m: 16, l: 20, xl: 28, xxl: 48 } as const;
export const radius = { s: 12, m: 16, l: 20, xl: 24, round: 9999 } as const;

/** Nunito, loaded in the root layout. No uppercase anywhere. */
export const fonts = {
    semibold: 'Nunito_600SemiBold',
    bold: 'Nunito_700Bold',
    extrabold: 'Nunito_800ExtraBold',
    black: 'Nunito_900Black',
} as const;

export const typography = {
    display: { fontFamily: fonts.black, fontSize: 46, letterSpacing: -1, fontVariant: ['tabular-nums'] as const },
    title: { fontFamily: fonts.black, fontSize: 24 },
    heading: { fontFamily: fonts.extrabold, fontSize: 16 },
    body: { fontFamily: fonts.semibold, fontSize: 15 },
    label: { fontFamily: fonts.bold, fontSize: 13 },
    caption: { fontFamily: fonts.semibold, fontSize: 12 },
} as const;

/** The recipe sheet, a kitchen notebook: its colours, fonts and measures, used nowhere else. */
export const sheet = {
    background: p.paper,
    grid: p.paperGrid,
    margin: p.paperMargin,
    ink: p.paperInk,
    title: p.paperRed,
    photoFrame: p.paperPhoto,
    /** One marker per stage, the same in its ingredients and in its steps. */
    markers: [p.markerYellow, p.markerPink, p.markerGreen, p.markerBlue, p.markerLilac, p.markerOrange],
    gridSize: 20,
    marginLine: 35,
    left: 50,
    right: 20,
    text: {
        title: { fontFamily: 'Caveat_700Bold', fontSize: 44, lineHeight: 48, color: p.paperInk },
        section: { fontFamily: 'Caveat_700Bold', fontSize: 36, lineHeight: 42, color: p.paperRed },
        stage: { fontFamily: 'Caveat_700Bold', fontSize: 28, lineHeight: 34, color: p.paperInk },
        body: { fontFamily: 'AtkinsonHyperlegible_400Regular', fontSize: 17, lineHeight: 25, color: p.paperInk },
        strong: { fontFamily: 'AtkinsonHyperlegible_700Bold', fontSize: 17, lineHeight: 25, color: p.paperInk },
    },
} as const;

/** Minimum touch target (Material guidance). */
export const TOUCH_TARGET = 48;

/** A theme for one part of the app whatever the user chose: the recipe sheet is paper, always light. */
export const FixedTheme = createContext<Theme | null>(null);

/** The theme the user chose in Profile: light by default, dark, or the phone's. */
export function useTheme(): Theme {
    const fixed = useContext(FixedTheme);
    const mode = useAppearance((s) => s.mode);
    const system = useColorScheme();
    const dark = mode === 'system' ? system === 'dark' : mode === 'dark';
    return fixed ?? (dark ? darkTheme : lightTheme);
}
