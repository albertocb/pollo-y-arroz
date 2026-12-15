import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useDbQuery } from '../db/useDbQuery';
import { t } from '../i18n';
import { searchFoods } from '../repositories/foods';
import type { FoodTarget, IngredientDraft } from '../store/batchDraft';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { Field } from './Field';
import { FoodList } from './FoodList';

/**
 * The raw ingredients of a batch or recipe: grams for each, plus three ways
 * to add one: search the foods, scan a pack, or type a label.
 */
export function IngredientEditor({ draft, target }: { draft: IngredientDraft; target: Exclude<FoodTarget, 'log'> }) {
    const { colors } = useTheme();
    const [query, setQuery] = useState('');
    const results = useDbQuery((d) => (query.trim() ? searchFoods(d, query, 12) : []));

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
                        <Field label={i.name} suffix="g" numeric value={i.rawGrams} onChangeText={(g) => draft.setRawGrams(n, g)} placeholder={t('batchNew.rawGrams')} />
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
            {/* Results go above the search box, so the keyboard does not hide them. */}
            <FoodList
                foods={results}
                onPick={(f) => {
                    draft.addIngredient({ foodId: f.id, name: f.name, state: f.state, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, fiber: f.fiber });
                    setQuery('');
                }}
            />
            {query.trim() && results.length === 0 ? (
                <Button
                    label={t('add.newFood')}
                    kind="quiet"
                    onPress={() => {
                        router.push({ pathname: '/alimento-nuevo', params: { name: query.trim(), for: target } });
                        setQuery('');
                    }}
                />
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s }}>
                <Field label={t('batchNew.searchIngredient')} placeholder={t('add.searchPlaceholder')} value={query} onChangeText={setQuery} autoCorrect={false} />
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('scan.title')}
                    onPress={() => router.push({ pathname: '/escanear', params: { for: target } })}
                    style={{ width: TOUCH_TARGET + 4, height: TOUCH_TARGET + 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft }}
                >
                    <Ionicons name="barcode-outline" size={26} color={colors.text} />
                </Pressable>
            </View>
        </Card>
    );
}
