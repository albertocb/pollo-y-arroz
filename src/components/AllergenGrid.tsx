import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ALLERGENS, type Allergen } from '../domain/allergens/allergens';
import { t } from '../i18n';
import { lightTheme, radius, spacing } from '../theme/theme';
import { ALLERGEN_ICONS } from './allergenIcons';
import { AppText } from './AppText';

// The buttons keep the light colours in dark mode too: the drawings read better on white.
const { colors } = lightTheme;

function AllergenIcon({ allergen, size = 34 }: { allergen: Allergen; size?: number }) {
    return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
            {ALLERGEN_ICONS[allergen].map((p, i) => (
                <Path key={i} d={p.d} fill={p.fill === 'none' ? 'none' : colors[p.fill]} stroke={colors.text} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
        </Svg>
    );
}

/** `on` is one of the user's; the other two are what a label says. */
export type AllergenMark = 'on' | 'contains' | 'may_contain';

const COLUMNS = 3;

/**
 * The 14, each with its drawing and name, small enough to be seen together
 * on one screen. A tap reports which one; the screen decides what it means.
 */
export function AllergenGrid({ marks, onPress, locked = [] }: { marks: Partial<Record<Allergen, AllergenMark>>; onPress: (allergen: Allergen) => void; locked?: readonly Allergen[] }) {
    const rows = Array.from({ length: Math.ceil(ALLERGENS.length / COLUMNS) }, (_, r) => ALLERGENS.slice(r * COLUMNS, (r + 1) * COLUMNS));
    return (
        <View style={{ gap: spacing.s }}>
            {rows.map((row) => (
                <View key={row[0]} style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.s }}>
                    {row.map((a) => {
                        const mark = marks[a];
                        const name = t(`allergen.${a}`);
                        const said = mark && mark !== 'on' ? t(`label.${mark}`) : null;
                        const background = mark === 'may_contain' ? colors.accentSoft : mark ? colors.primarySoft : colors.surface;
                        return (
                            <Pressable
                                key={a}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: !!mark, disabled: locked.includes(a) }}
                                accessibilityLabel={said ? `${name}: ${said}` : name}
                                disabled={locked.includes(a)}
                                onPress={() => onPress(a)}
                                style={({ pressed }) => ({
                                    flexBasis: 0,
                                    flexGrow: 1,
                                    maxWidth: '33%',
                                    minHeight: 72,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: spacing.xs,
                                    gap: 2,
                                    borderRadius: radius.m,
                                    borderWidth: mark ? 2 : 1,
                                    borderColor: mark ? colors.primary : colors.controlLine,
                                    backgroundColor: background,
                                    opacity: pressed ? 0.7 : 1,
                                })}
                            >
                                <AllergenIcon allergen={a} />
                                <AppText variant="label" numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.text, textAlign: 'center' }}>
                                    {name}
                                </AppText>
                                {said ? (
                                    <AppText variant="caption" style={{ color: colors.overText, textAlign: 'center' }}>
                                        {said}
                                    </AppText>
                                ) : null}
                                {mark === 'on' ? <Ionicons name="checkmark-circle" size={20} color={colors.primaryText} style={{ position: 'absolute', top: 4, right: 4 }} /> : null}
                            </Pressable>
                        );
                    })}
                </View>
            ))}
        </View>
    );
}
