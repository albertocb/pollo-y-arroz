import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { foodDetail } from '../components/FoodList';
import { Header } from '../components/Header';
import { Divider, ListRow } from '../components/ListRow';
import { useDbQuery } from '../db/useDbQuery';
import { t } from '../i18n';
import { searchFoods } from '../repositories/foods';
import { addToDraft, type FoodTarget } from '../store/batchDraft';
import { radius, spacing, TOUCH_TARGET, useTheme } from '../theme/theme';

/**
 * Picks one ingredient for the batch or recipe being written, or the food
 * of a quick batch. The search box
 * stays at the top and the results scroll under it, so the keyboard never
 * hides them.
 */
export default function PickIngredient() {
    const params = useLocalSearchParams<{ for?: FoodTarget }>();
    const target: 'batch' | 'recipe' | 'quick' = params.for === 'recipe' || params.for === 'quick' ? params.for : 'batch';
    const { colors } = useTheme();
    const [query, setQuery] = useState('');
    const results = useDbQuery((d) => (query.trim() ? searchFoods(d, query, 40) : []));

    return (
        <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
                <View style={{ padding: spacing.m, paddingBottom: spacing.s, gap: spacing.m }}>
                    <Header title={target === 'quick' ? t('quick.pickTitle') : t('batchNew.searchIngredient')} />
                    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s }}>
                        <Field label={t('add.search')} placeholder={t('add.searchPlaceholder')} value={query} onChangeText={setQuery} autoCorrect={false} autoFocus />
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('scan.title')}
                            onPress={() => router.replace({ pathname: '/escanear', params: { for: target } })}
                            style={{ width: TOUCH_TARGET + 4, height: TOUCH_TARGET + 4, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft }}
                        >
                            <Ionicons name="barcode-outline" size={26} color={colors.text} />
                        </Pressable>
                    </View>
                </View>
                <FlatList
                    data={results}
                    keyExtractor={(f) => String(f.id)}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ paddingHorizontal: spacing.m, paddingBottom: spacing.m }}
                    ItemSeparatorComponent={Divider}
                    renderItem={({ item: f }) => (
                        <ListRow
                            title={f.name}
                            detail={foodDetail(f)}
                            onPress={() => {
                                // A quick batch is of this one food: on to its own screen.
                                if (target === 'quick') return router.replace({ pathname: '/lote-rapido', params: { foodId: f.id } });
                                addToDraft(target, { foodId: f.id, name: f.name, state: f.state, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, fiber: f.fiber });
                                router.back();
                            }}
                        />
                    )}
                    ListEmptyComponent={
                        query.trim() ? (
                            <AppText secondary style={{ paddingVertical: spacing.s }}>
                                {t('add.noResults')}
                            </AppText>
                        ) : (
                            <AppText secondary style={{ paddingVertical: spacing.s }}>
                                {t('ingredient.hint')}
                            </AppText>
                        )
                    }
                />
                <View style={{ paddingHorizontal: spacing.m, paddingBottom: spacing.m, paddingTop: spacing.s }}>
                    <Button label={t('add.newFood')} kind="quiet" onPress={() => router.replace({ pathname: '/alimento-nuevo', params: { name: query.trim(), for: target } })} />
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
