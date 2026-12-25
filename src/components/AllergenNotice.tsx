import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { alerts, type Finding } from '../domain/allergens/allergens';
import { t } from '../i18n';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { likelyLines, lines } from './allergenLabels';
import { AppText } from './AppText';
import { Card } from './Card';

/**
 * What the app knows of the user's allergens in a food (`foodId`) or in a
 * dish. A warning stands out; "unconfirmed" is quiet, with the way to solve
 * it: reading the label; it stands out when the name points to the allergen. Nothing at all for who has no allergies.
 */
export function AllergenNotice({ findings, foodId }: { findings: readonly Finding[]; foodId?: number | null }) {
    const { colors } = useTheme();
    if (findings.length === 0) return null;
    // One food not saved yet (id 0) or a supplement with none behind it needs no ": ingredient".
    const dish = foodId == null && findings.some((f) => f.foods.some((x) => x.id > 0));
    const warned = alerts(findings).length > 0;
    const unconfirmed = findings.filter((f) => f.status === 'unconfirmed');
    const likely = likelyLines(findings, dish);
    // What the lines above already say is not repeated.
    const rest = unconfirmed.flatMap((f) => {
        const foods = f.foods.filter((x) => !f.likely?.some((l) => l.id === x.id));
        return foods.length || !f.likely ? [{ ...f, foods }] : [];
    });
    const quiet = [...lines(findings, 'traces_off', dish), ...lines(findings, 'not_declared', dish), ...lines(findings, 'by_nature', dish)];
    // In a dish, the ingredients whose label is still to be read (id 0: not saved yet).
    const toReview = [...new Map(unconfirmed.flatMap((f) => f.foods).map((f) => [f.id, f.name]))].filter(([id]) => id > 0);
    const review = (id: number) => router.push({ pathname: '/etiqueta', params: { foodId: id } });

    return (
        <Card style={{ gap: spacing.s, ...(warned ? { backgroundColor: colors.accentSoft, borderColor: colors.overFill } : likely.length ? { backgroundColor: colors.primarySoft, borderColor: colors.primary } : null) }}>
            {warned ? (
                <View style={{ flexDirection: 'row', gap: spacing.s }} accessibilityRole="alert">
                    <Ionicons name="warning" size={22} color={colors.overText} />
                    <View style={{ flex: 1, gap: 2 }}>
                        {[...lines(findings, 'contains', dish), ...lines(findings, 'may_contain', dish)].map((line) => (
                            <AppText key={line} variant="heading" style={{ color: colors.overText }}>
                                {line}
                            </AppText>
                        ))}
                    </View>
                </View>
            ) : null}
            {likely.length ? (
                <View style={{ flexDirection: 'row', gap: spacing.s }} accessibilityRole="alert">
                    <Ionicons name="help-circle" size={22} color={warned ? colors.overText : colors.primaryText} />
                    <View style={{ flex: 1, gap: 2 }}>
                        {likely.map((line) => (
                            <AppText key={line} variant="heading">
                                {line}
                            </AppText>
                        ))}
                    </View>
                </View>
            ) : null}
            {lines(rest, 'unconfirmed', dish).map((line) => (
                <AppText key={line} variant="caption">
                    {line}
                </AppText>
            ))}
            {quiet.map((line) => (
                <AppText key={line} variant="caption" secondary>
                    {line}
                </AppText>
            ))}
            <AppText variant="caption" secondary>
                {t('allergens.always')}
            </AppText>
            {(dish ? toReview : foodId != null ? [[foodId, ''] as const] : []).map(([id, name]) => (
                <Pressable key={id} accessibilityRole="button" onPress={() => review(id)} style={{ minHeight: TOUCH_TARGET, justifyContent: 'center' }}>
                    <AppText variant="label" style={{ color: colors.primaryText }}>
                        {dish ? t('allergens.reviewOf', { name }) : t('allergens.review')}
                    </AppText>
                </Pressable>
            ))}
        </Card>
    );
}
