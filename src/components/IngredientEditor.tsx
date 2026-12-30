import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useDbQuery } from '../db/useDbQuery';
import type { Part } from '../domain/recipes/lines';
import { t } from '../i18n';
import { checkFoods } from '../repositories/allergens';
import type { IngredientDraft } from '../store/batchDraft';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AllergenNotice } from './AllergenNotice';
import { AmountField } from './AmountField';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';

/**
 * The raw ingredients of a batch: grams for each, plus three ways
 * to add one: search the foods (on its own screen), scan a pack, or type a label.
 */
export function IngredientEditor({ draft, unweighed = [] }: { draft: IngredientDraft; /** What else goes in, for the allergens. */ unweighed?: readonly Part[] }) {
    const { colors } = useTheme();
    const findings = useDbQuery((d) => (draft.ingredients.length || unweighed.length ? checkFoods(d, [...draft.ingredients.map((i) => i.foodId), ...unweighed]) : []));

    return (
        <Card style={{ gap: spacing.m }}>
            <View>
                <AppText variant="heading">{t('batchNew.ingredients')}</AppText>
                <AppText variant="caption" secondary>
                    {t('batchNew.oilHint')}
                </AppText>
            </View>
            {draft.ingredients.map((i, n) => (
                <View key={`${i.foodId}-${n}`} style={{ gap: spacing.xs }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s }}>
                        <AmountField label={i.name} density={i.density} unit={i.unit ?? 'g'} onUnit={(u) => draft.setUnit(n, u)} value={i.rawGrams} onChangeText={(g) => draft.setRawGrams(n, g)} placeholder={i.density ? undefined : t('batchNew.rawGrams')} />
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${t('common.delete')} ${i.name}`}
                            onPress={() => draft.removeIngredient(n)}
                            style={{ width: TOUCH_TARGET, height: TOUCH_TARGET + 4, alignItems: 'center', justifyContent: 'center' }}
                        >
                            <Ionicons name="close" size={22} color={colors.textSecondary} />
                        </Pressable>
                    </View>
                    {i.state === 'cooked' ? (
                        <AppText variant="caption" style={{ color: colors.overText }}>
                            {t('batchNew.notRaw')}
                        </AppText>
                    ) : null}
                </View>
            ))}
            <AllergenNotice findings={findings} />
            <View style={{ flexDirection: 'row', gap: spacing.s }}>
                <Button label={t('batchNew.searchIngredient')} kind="quiet" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/ingrediente', params: { for: 'batch' } })} />
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('scan.title')}
                    onPress={() => router.push({ pathname: '/escanear', params: { for: 'batch' } })}
                    style={{ width: TOUCH_TARGET + 4, height: TOUCH_TARGET + 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft }}
                >
                    <Ionicons name="barcode-outline" size={26} color={colors.text} />
                </Pressable>
            </View>
        </Card>
    );
}
