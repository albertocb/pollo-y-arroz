import { useColorScheme } from 'react-native';
import { palette } from './palette';

export type Theme = {
    dark: boolean;
    colors: {
        background: string;
        surface: string;
        border: string;
        text: string;
        textSecondary: string;
        primary: string;
        onPrimary: string;
        secondary: string;
        onTarget: string;
        warning: string;
        danger: string;
        protein: string;
        carbs: string;
        fat: string;
    };
};

export const lightTheme: Theme = {
    dark: false,
    colors: {
        background: palette.cream,
        surface: palette.paper,
        border: palette.sand,
        text: palette.ink,
        textSecondary: palette.inkSoft,
        primary: palette.saffron,
        onPrimary: palette.ink,
        secondary: palette.terracotta,
        onTarget: palette.olive,
        warning: palette.warning,
        danger: palette.danger,
        protein: palette.protein,
        carbs: palette.carbs,
        fat: palette.fat,
    },
};

export const darkTheme: Theme = {
    dark: true,
    colors: {
        background: palette.charcoal,
        surface: palette.ember,
        border: palette.bark,
        text: palette.linen,
        textSecondary: palette.linenSoft,
        primary: palette.saffron,
        onPrimary: palette.charcoal,
        secondary: palette.terracotta,
        onTarget: palette.oliveLight,
        warning: palette.warning,
        danger: palette.dangerDark,
        protein: palette.protein,
        carbs: palette.carbs,
        fat: palette.fat,
    },
};

export const spacing = { xs: 4, s: 8, m: 16, l: 24, xl: 32, xxl: 48 } as const;
export const radius = { s: 8, m: 14, l: 20, round: 9999 } as const;

/** DM Sans, loaded in the root layout. Numbers use tabular figures so they do not jump. */
export const fonts = {
    regular: 'DMSans_400Regular',
    medium: 'DMSans_500Medium',
    bold: 'DMSans_700Bold',
} as const;

export const typography = {
    display: { fontFamily: fonts.bold, fontSize: 44, fontVariant: ['tabular-nums'] as const },
    title: { fontFamily: fonts.bold, fontSize: 24 },
    heading: { fontFamily: fonts.medium, fontSize: 18 },
    body: { fontFamily: fonts.regular, fontSize: 16 },
    label: { fontFamily: fonts.medium, fontSize: 14 },
    caption: { fontFamily: fonts.regular, fontSize: 13 },
} as const;

/** Minimum touch target (Material guidance). */
export const TOUCH_TARGET = 48;

export function useTheme(): Theme {
    return useColorScheme() === 'dark' ? darkTheme : lightTheme;
}
