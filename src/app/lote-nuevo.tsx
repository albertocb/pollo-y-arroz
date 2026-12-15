import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Field } from '../components/Field';
import { FoodList } from '../components/FoodList';
import { Header } from '../components/Header';
import { NutrientsCard } from '../components/NutrientsCard';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { localDate } from '../domain/common/dates';
import { parseDecimal } from '../domain/common/numbers';
import { batchTotal, portionByFraction } from '../domain/nutrition/batch';
import { t } from '../i18n';
import { createBatch } from '../repositories/batches';
import { searchFoods } from '../repositories/foods';
import { useBatchDraft } from '../store/batchDraft';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';

/** Raw ingredients plus the total cooked weight; every portion is worked out from them. */
export default function NewBatch() {
    const { colors } = useTheme();
    const draft = useBatchDraft();
    const [query, setQuery] = useState('');
    const [error, setError] = useState<string | null>(null);
    const results = useDbQuery((d) => (query.trim() ? searchFoods(d, query, 12) : []));

    const ingredients = draft.ingredients.map((i) => ({ ...i, grams: parseDecimal(i.rawGrams) }));
    const valid = ingredients.filter((i) => i.grams && i.grams > 0);
    const total = valid.length ? batchTotal(valid.map((i) => ({ rawGrams: i.grams!, per100g: i }))) : null;
    const cooked = parseDecimal(draft.cookedGrams);
    const portions = draft.portions.trim() ? Number(draft.portions) : null;
    const portionsValid = portions == null || (Number.isInteger(portions) && portions > 0);

    const save = () => {
        if (!draft.name.trim() || valid.length === 0 || valid.length !== ingredients.length || !cooked || !portionsValid) return setError(t('batchNew.errorRequired'));
        const id = createBatch(db, {
            name: draft.name,
            cookedGrams: cooked,
            portions,
            cookedOn: localDate(),
            ingredients: valid.map((i) => ({ foodId: i.foodId, rawGrams: i.grams! })),
        });
        draft.reset();
        router.replace({ pathname: '/lote/[id]', params: { id } });
    };

    return (
        <Screen pushed footer={<Button label={t('batchNew.save')} onPress={save} />}>
            <Header title={t('batchNew.title')} />
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('batchNew.name')} placeholder={t('batchNew.namePlaceholder')} value={draft.name} onChangeText={draft.setName} />
            </View>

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
                <View style={{ flexDirection: 'row' }}>
                    <Field label={t('batchNew.searchIngredient')} placeholder={t('add.searchPlaceholder')} value={query} onChangeText={setQuery} autoCorrect={false} />
                </View>
                <FoodList
                    foods={results}
                    onPick={(f) => {
                        draft.addIngredient({ foodId: f.id, name: f.name, state: f.state, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, fiber: f.fiber });
                        setQuery('');
                    }}
                />
                {query.trim() && results.length === 0 ? (
                    <Button label={t('add.newFood')} kind="quiet" onPress={() => router.push({ pathname: '/alimento-nuevo', params: { name: query.trim(), for: 'batch' } })} />
                ) : null}
            </Card>

            <View style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('batchNew.cooked')} suffix="g" numeric value={draft.cookedGrams} onChangeText={draft.setCookedGrams} placeholder="2000" />
                </View>
                <AppText variant="caption" secondary>
                    {t('batchNew.cookedHint')}
                </AppText>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.m }}>
                <Field label={t('batchNew.portions')} keyboardType="number-pad" value={draft.portions} onChangeText={draft.setPortions} placeholder="5" />
                <View style={{ flex: 1 }} />
            </View>

            {total ? <NutrientsCard title={t('batchNew.total')} n={total} /> : null}
            {total && portions && portionsValid ? <NutrientsCard title={t('batch.perPortion')} n={portionByFraction(total, portions)} /> : null}
            {error ? <AppText style={{ color: colors.overText }}>{error}</AppText> : null}
        </Screen>
    );
}
