import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, Pressable, View, type ScrollView } from 'react-native';
import { AllergenNotice } from '../components/AllergenNotice';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { Fold } from '../components/Fold';
import { KindPicker } from '../components/KindPicker';
import { NutrientsCard } from '../components/NutrientsCard';
import { RecipeLines } from '../components/RecipeLines';
import { usualStages } from '../components/recipeLabels';
import { Screen } from '../components/Screen';
import { addIngredientsTo, StageEditor } from '../components/StageEditor';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { FREEZES } from '../db/schema';
import { batchTotal } from '../domain/nutrition/batch';
import { badNumbers, draftGrams, draftPart, fromDraft, lineProblem } from '../domain/recipes/draft';
import { isRecipeKind } from '../domain/recipes/kinds';
import { t } from '../i18n';
import { deleteRecipePhoto, pickRecipePhoto } from '../media/recipePhotos';
import { checkFoods } from '../repositories/allergens';
import { createRecipe, updateRecipe, type Freezes } from '../repositories/recipes';
import { useRecipeDraft } from '../store/batchDraft';
import { showDialog } from '../store/dialog';
import { radius, spacing, TOUCH_TARGET, useTheme } from '../theme/theme';

/**
 * Writes a new recipe or edits one. Only the name and an ingredient are
 * needed: stages, oven, photo and notes stay folded until they are wanted.
 */
export default function EditRecipe() {
    const { colors } = useTheme();
    const draft = useRecipeDraft();
    const [error, setError] = useState<string | null>(null);
    // Photos taken here and then replaced or abandoned are removed, so none pile up.
    const [originalPhoto] = useState(draft.photoUri);

    // The stage last written into is the one open, also on coming back from its
    // ingredients. Closing the one above moves everything, so it is brought into sight.
    const openStage = draft.activeStage;
    const setOpenStage = draft.setActiveStage;
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const stagesBox = useRef<ComponentRef<typeof View>>(null);
    const openCard = useRef<ComponentRef<typeof View>>(null);
    const stagesTop = useRef(0);
    useEffect(() => {
        if (openStage == null) return;
        const frame = requestAnimationFrame(() => {
            if (stagesBox.current) openCard.current?.measureLayout(stagesBox.current, (_x, y) => scroll.current?.scrollTo({ y: stagesTop.current + y - spacing.s, animated: false }));
        });
        return () => cancelAnimationFrame(frame);
    }, [openStage]);
    const findings = useDbQuery((d) => (draft.ingredients.length ? checkFoods(d, draft.ingredients.map(draftPart)) : []));

    // Like the recipe once saved: optional lines are left out.
    const counted = draft.ingredients.flatMap((i) => {
        const grams = i.foodId == null || i.optional ? null : draftGrams(i);
        return grams ? [{ rawGrams: grams, per100g: i }] : [];
    });
    const total = counted.length ? batchTotal(counted) : null;
    const loose = draft.ingredients.map((line, index) => ({ line, index })).filter(({ line }) => !draft.stages.some((s) => s.key === line.stage));

    const takePhoto = async (from: 'camera' | 'library') => {
        const uri = await pickRecipePhoto(from);
        if (!uri) return;
        if (draft.photoUri !== originalPhoto) deleteRecipePhoto(draft.photoUri);
        draft.setPhotoUri(uri);
    };

    const save = () => {
        if (!draft.name.trim()) return setError(t('recipeEdit.errorName'));
        if (!draft.ingredients.length) return setError(t('recipeEdit.errorIngredients'));
        const wrong = draft.ingredients.find(lineProblem);
        if (wrong) return setError(t('recipeEdit.errorGrams', { name: wrong.name || t('line.name') }));
        if (badNumbers(draft)) return setError(t('recipeEdit.errorNumbers'));
        const input = { ...fromDraft(draft, (n) => t('recipeEdit.stageUnnamed', { n })), name: draft.name, notes: draft.notes, freezes: draft.freezes, photoUri: draft.photoUri };
        let id = draft.id;
        if (id) updateRecipe(db, id, input);
        else id = createRecipe(db, input);
        if (originalPhoto && originalPhoto !== draft.photoUri) deleteRecipePhoto(originalPhoto);
        draft.reset();
        router.replace({ pathname: '/receta/[id]', params: { id } });
    };

    const ovenLikely = draft.kind === 'cake' || draft.kind === 'oven' || !!(draft.ovenC || draft.ovenFanC || draft.tins || draft.tinCm);
    const freezeOptions: { value: Freezes | 'none'; label: string }[] = [...FREEZES.map((f) => ({ value: f, label: t(`freezes.${f}`) })), { value: 'none', label: t('freezes.none') }];

    return (
        <Screen pushed scroll={scroll} footer={<Button label={t('recipeEdit.save')} onPress={save} />}>
            <Header title={draft.id ? t('recipeEdit.editTitle') : t('recipeEdit.newTitle')} />
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('batchNew.name')} placeholder={t('recipeEdit.namePlaceholder')} value={draft.name} onChangeText={draft.setName} />
            </View>

            <KindPicker />

            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.m }}>
                <Field label={t('recipeEdit.servings')} keyboardType="number-pad" value={draft.servingsMin} onChangeText={(servingsMin) => draft.setDetails({ servingsMin })} placeholder="8" />
                <Field label={t('recipeEdit.upTo')} keyboardType="number-pad" value={draft.servingsMax} onChangeText={(servingsMax) => draft.setDetails({ servingsMax })} placeholder="10" />
            </View>

            {draft.stages.length === 0 || loose.length ? (
                <Card style={{ gap: spacing.s }}>
                    <AppText variant="heading">{t(draft.stages.length ? 'recipeEdit.unstaged' : 'recipeEdit.ingredients')}</AppText>
                    <AppText variant="caption" secondary>
                        {t('batchNew.oilHint')}
                    </AppText>
                    <View>
                        <RecipeLines lines={loose} />
                    </View>
                    <Button label={t('recipeEdit.addIngredients')} kind="quiet" onPress={() => addIngredientsTo(null)} />
                </Card>
            ) : null}

            <View ref={stagesBox} onLayout={(e) => (stagesTop.current = e.nativeEvent.layout.y)} style={{ gap: spacing.s }}>
                <AppText variant="heading">{t('recipeEdit.stages')}</AppText>
                {draft.stages.length === 0 ? (
                    <AppText variant="caption" secondary>
                        {t('recipeEdit.stagesHint')}
                    </AppText>
                ) : null}
                {draft.stages.map((s, n) => (
                    <View key={s.key} ref={openStage === s.key ? openCard : undefined} collapsable={false}>
                        <StageEditor stage={s} number={n + 1} count={draft.stages.length} open={openStage === s.key} onOpen={() => setOpenStage(openStage === s.key ? null : s.key)} />
                    </View>
                ))}
                <AppText variant="label" secondary>
                    {t('recipeEdit.addStage')}
                </AppText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s }}>
                    {(isRecipeKind(draft.kind) ? usualStages(draft.kind) : []).map((s) => (
                        <AddChip key={s.name} label={s.name} onPress={() => draft.copyStages([s])} />
                    ))}
                    <AddChip label={t('recipeEdit.stageOther')} onPress={() => setOpenStage(draft.addStage())} />
                </View>
            </View>

            <AllergenNotice findings={findings} />

            <Fold key={ovenLikely ? 'oven' : 'no-oven'} title={t('recipeEdit.oven')} startOpen={ovenLikely}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.m }}>
                    <Field label={t('recipeEdit.ovenC')} suffix="°C" keyboardType="number-pad" value={draft.ovenC} onChangeText={(ovenC) => draft.setDetails({ ovenC })} placeholder="180" />
                    <Field label={t('recipeEdit.ovenFanC')} suffix="°C" keyboardType="number-pad" value={draft.ovenFanC} onChangeText={(ovenFanC) => draft.setDetails({ ovenFanC })} placeholder="160" />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.m }}>
                    <Field label={t('recipeEdit.tins')} keyboardType="number-pad" value={draft.tins} onChangeText={(tins) => draft.setDetails({ tins })} placeholder="2" />
                    <Field label={t('recipeEdit.tinCm')} suffix="cm" numeric value={draft.tinCm} onChangeText={(tinCm) => draft.setDetails({ tinCm })} placeholder="20" />
                </View>
            </Fold>

            <Fold title={t('recipeEdit.more')} startOpen={!!(draft.photoUri || draft.notes || draft.freezes)}>
                <View style={{ gap: spacing.s }}>
                    {draft.photoUri ? (
                        <Image source={{ uri: draft.photoUri }} accessibilityIgnoresInvertColors style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.l, backgroundColor: colors.line }} />
                    ) : (
                        <View style={{ width: '100%', aspectRatio: 16 / 7, borderRadius: radius.l, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', gap: spacing.xs }}>
                            <Ionicons name="camera-outline" size={32} color={colors.primaryText} />
                            <AppText secondary>{t('recipeEdit.photoHint')}</AppText>
                        </View>
                    )}
                    <View style={{ flexDirection: 'row', gap: spacing.s }}>
                        <Button label={t('recipeEdit.takePhoto')} kind="quiet" style={{ flex: 1 }} onPress={() => takePhoto('camera')} />
                        <Button label={t('recipeEdit.pickPhoto')} kind="quiet" style={{ flex: 1 }} onPress={() => takePhoto('library')} />
                    </View>
                    {draft.photoUri ? (
                        <Pressable accessibilityRole="button" onPress={() => draft.setPhotoUri(null)} style={{ alignSelf: 'flex-start', paddingVertical: spacing.s }}>
                            <AppText variant="label" style={{ color: colors.overText }}>
                                {t('recipeEdit.removePhoto')}
                            </AppText>
                        </Pressable>
                    ) : null}
                </View>

                <View style={{ gap: spacing.xs }}>
                    <AppText variant="label" secondary>
                        {t('recipeEdit.freezes')}
                    </AppText>
                    <Chips options={freezeOptions} value={draft.freezes ?? 'none'} onChange={(v) => draft.setFreezes(v === 'none' ? null : v)} />
                    <AppText variant="caption" secondary>
                        {t('recipeEdit.freezesHint')}
                    </AppText>
                </View>

                <View style={{ flexDirection: 'row' }}>
                    <Field label={t('recipeEdit.notes')} placeholder={t('recipeEdit.notesPlaceholder')} value={draft.notes} onChangeText={draft.setNotes} multiline style={{ minHeight: 80, paddingVertical: spacing.s, textAlignVertical: 'top' }} />
                </View>
            </Fold>

            {total ? <NutrientsCard title={t('recipeEdit.total')} n={total} /> : null}
            {!draft.id && (draft.name || draft.ingredients.length > 0 || draft.photoUri) ? (
                <Button
                    label={t('recipeEdit.startOver')}
                    kind="quiet"
                    onPress={() =>
                        showDialog(t('recipeEdit.startOver'), t('recipeEdit.startOverBody'), [
                            { text: t('common.cancel'), style: 'cancel' },
                            {
                                text: t('recipeEdit.startOver'),
                                style: 'destructive',
                                onPress: () => {
                                    if (draft.photoUri !== originalPhoto) deleteRecipePhoto(draft.photoUri);
                                    draft.reset();
                                },
                            },
                        ])
                    }
                />
            ) : null}
            {error ? <AppText style={{ color: colors.overText }}>{error}</AppText> : null}
        </Screen>
    );
}

/** Adds something each time it is tapped, unlike a chip that is chosen. */
function AddChip({ label, onPress }: { label: string; onPress: () => void }) {
    const { colors } = useTheme();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('recipeEdit.addStage')}: ${label}`}
            onPress={onPress}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: TOUCH_TARGET, paddingHorizontal: spacing.m, borderRadius: radius.round, borderWidth: 1.5, borderColor: colors.controlLine, borderStyle: 'dashed' }}
        >
            <Ionicons name="add" size={16} color={colors.primaryText} />
            <AppText variant="label">{label}</AppText>
        </Pressable>
    );
}
