import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useDeferredValue, useMemo, useRef, type ComponentRef } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alertLabel } from '../components/allergenLabels';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { confirmAllergens } from '../components/confirmAllergens';
import { Field } from '../components/Field';
import { foodDetail } from '../components/FoodList';
import { Header } from '../components/Header';
import { KeyboardRoom } from '../components/KeyboardRoom';
import { Divider, ListRow } from '../components/ListRow';
import { RecipeLines } from '../components/RecipeLines';
import { quantityText } from '../components/recipeLabels';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { formatNumber } from '../domain/common/numbers';
import { pickFood } from '../domain/nutrition/pickedFood';
import { lineFrom } from '../domain/recipes/draft';
import { looseName } from '../domain/recipes/lines';
import { parseLine } from '../domain/recipes/parseLine';
import { deviceLanguage, t } from '../i18n';
import { checkEach, checkFoods } from '../repositories/allergens';
import { findForRecipe, foodFromTable, getFood, type Food } from '../repositories/foods';
import { suggestFoods, type Suggestion } from '../sources/cofid';
import { useRecipeDraft } from '../store/batchDraft';
import { radius, spacing, TOUCH_TARGET, useTheme } from '../theme/theme';

type Row = { kind: 'food'; food: Food } | { kind: 'table'; food: Suggestion };

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Writes a recipe's ingredients one after another without leaving the
 * keyboard: a line as it is in any recipe, then a tap on its food. The amount,
 * the measure and how it goes in are read from the line with fixed rules.
 */
export default function RecipeIngredients() {
    const { colors } = useTheme();
    const draft = useRecipeDraft();
    // The last line written stays in sight above the keyboard.
    const list = useRef<ComponentRef<typeof ScrollView>>(null);
    const toEnd = () => list.current?.scrollToEnd({ animated: false });
    const at = draft.stages.findIndex((s) => s.key === draft.activeStage);
    const stage = at < 0 ? null : draft.stages[at];
    const next = stage ? draft.stages[at + 1] : undefined;
    const nameOf = (n: number) => draft.stages[n].name.trim() || t('recipeEdit.stageUnnamed', { n: n + 1 });

    const parsed = parseLine(draft.lineText);
    const query = useDeferredValue(parsed.name);
    const saved = useDbQuery((d) => (query ? findForRecipe(d, query) : []));
    const tables = useMemo(() => (query.length >= 3 ? suggestFoods(query, deviceLanguage(), 6).filter((s) => s.state !== 'cooked') : []), [query]);
    const rows: Row[] = [
        ...saved.map((food): Row => ({ kind: 'food', food })),
        // Those already on the phone are above, under their own name.
        ...tables.filter((s) => !s.genericKey || !saved.some((f) => f.genericKey === s.genericKey)).slice(0, saved.length > 3 ? 2 : 4).map((food): Row => ({ kind: 'table', food })),
    ];
    const allergens = useDbQuery((d) => checkEach(d, saved.map((f) => f.id)));
    const added = draft.ingredients.map((line, index) => ({ line, index })).filter(({ line }) => (line.stage ?? null) === (stage?.key ?? null));

    const add = (food: Food | null) => {
        const go = () => draft.addLine(lineFrom(parsed, food ? pickFood(food) : null, stage?.key ?? null));
        confirmAllergens(checkFoods(db, [food ? food.id : looseName(parsed)]), food?.name ?? parsed.name, go);
    };
    const pick = (row: Row) => add(row.kind === 'food' ? row.food : getFood(db, foodFromTable(db, capital(parsed.name), row.food))!);

    const read = [quantityText({ rawGrams: null, measure: parsed.measure, estimated: false, density: null }), parsed.amount == null ? null : `${parsed.estimated ? '~' : ''}${formatNumber(parsed.amount, parsed.amount % 1 ? 1 : 0)} ${parsed.unit}`, parsed.format, parsed.optional ? t('line.optional') : null].filter(Boolean).join(' · ');

    // Something weighed counts, so its food goes first and the plain text last.
    const weighed = parsed.amount != null && rows.length > 0;
    const onlyText = (
        <View>
            <ListRow title={t('line.onlyText', { name: parsed.name })} detail={t('line.onlyTextDetail')} onPress={() => add(null)} right={<Ionicons name="text-outline" size={20} color={colors.textSecondary} />} />
            {weighed ? null : <Divider />}
        </View>
    );

    return (
        <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
            <KeyboardRoom>
                <View style={{ paddingHorizontal: spacing.m, paddingTop: spacing.s, gap: spacing.s }}>
                    <Header title={stage ? nameOf(at) : t('recipeEdit.ingredients')} />
                    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s }}>
                        <Field label={t('line.write')} placeholder={t('line.placeholder')} value={draft.lineText} onChangeText={draft.setLineText} autoCorrect={false} autoCapitalize="none" autoFocus submitBehavior="submit" />
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('scan.title')}
                            onPress={() => router.push({ pathname: '/escanear', params: { for: 'recipe' } })}
                            style={{ width: TOUCH_TARGET + 4, height: TOUCH_TARGET + 4, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft }}
                        >
                            <Ionicons name="barcode-outline" size={26} color={colors.text} />
                        </Pressable>
                    </View>
                    {parsed.name && read ? <AppText variant="label" style={{ color: colors.onTargetText }}>{read}</AppText> : null}
                    {parsed.name && parsed.amount == null && !parsed.toTaste ? (
                        <AppText variant="caption" secondary>
                            {t('line.willMiss')}
                        </AppText>
                    ) : null}
                </View>
                {parsed.name ? (
                    <FlatList
                        data={rows}
                        keyExtractor={(r) => `${r.kind}-${r.food.id}`}
                        keyboardShouldPersistTaps="always"
                        contentContainerStyle={{ paddingHorizontal: spacing.m, paddingBottom: spacing.m }}
                        ItemSeparatorComponent={Divider}
                        ListHeaderComponent={weighed ? undefined : onlyText}
                        renderItem={({ item: r }) =>
                            r.kind === 'food' ? (
                                <ListRow title={r.food.name} detail={foodDetail(r.food)} warning={alertLabel(allergens.get(r.food.id))} onPress={() => pick(r)} />
                            ) : (
                                <ListRow title={r.food.name} detail={`${t('line.fromTables')} · ${formatNumber(r.food.kcal)} kcal${r.food.genericKey ? '' : ` · ${t('line.savedAs', { name: capital(parsed.name) })}`}`} onPress={() => pick(r)} />
                            )
                        }
                        ListFooterComponent={
                            <View>
                                {weighed ? <Divider /> : null}
                                {weighed ? onlyText : null}
                                <Button label={t('add.newFood')} kind="quiet" style={{ marginTop: spacing.s }} onPress={() => router.push({ pathname: '/alimento-nuevo', params: { name: capital(parsed.name), for: 'recipe' } })} />
                            </View>
                        }
                    />
                ) : (
                    <ScrollView
                        ref={list}
                        onLayout={toEnd}
                        onContentSizeChange={toEnd}
                        keyboardShouldPersistTaps="handled"
                        style={{ flex: 1 }}
                        contentContainerStyle={{ paddingHorizontal: spacing.m, paddingBottom: spacing.m }}
                    >
                        {added.length < 2 ? (
                            <AppText variant="caption" secondary style={{ paddingVertical: spacing.s }}>
                                {t('line.hint')}
                            </AppText>
                        ) : null}
                        <RecipeLines lines={added} />
                    </ScrollView>
                )}
                {/* While a line is being written its foods need the room, more so with large text. */}
                {parsed.name ? null : (
                    <View style={{ flexDirection: 'row', gap: spacing.s, paddingHorizontal: spacing.m, paddingBottom: spacing.m, paddingTop: spacing.s }}>
                        <Button label={t('line.done')} kind={next ? 'quiet' : 'main'} style={next ? undefined : { flex: 1 }} onPress={() => router.back()} />
                        {next ? <Button label={t('line.next', { name: nameOf(at + 1) })} style={{ flex: 1 }} onPress={() => draft.setActiveStage(next.key)} /> : null}
                    </View>
                )}
            </KeyboardRoom>
        </SafeAreaView>
    );
}
