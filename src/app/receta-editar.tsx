import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { IngredientEditor } from '../components/IngredientEditor';
import { NutrientsCard } from '../components/NutrientsCard';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { FREEZES } from '../db/schema';
import { parseDecimal } from '../domain/common/numbers';
import { batchTotal } from '../domain/nutrition/batch';
import { t } from '../i18n';
import { deleteRecipePhoto, pickRecipePhoto } from '../media/recipePhotos';
import { createRecipe, updateRecipe, type Freezes } from '../repositories/recipes';
import { useRecipeDraft } from '../store/batchDraft';
import { showDialog } from '../store/dialog';
import { radius, spacing, useTheme } from '../theme/theme';

/** Writes a new recipe or edits one: photo, usual raw amounts, how it freezes, notes. */
export default function EditRecipe() {
    const { colors } = useTheme();
    const draft = useRecipeDraft();
    const [error, setError] = useState<string | null>(null);
    // Photos taken here and then replaced or abandoned are removed, so none pile up.
    const [originalPhoto] = useState(draft.photoUri);

    const ingredients = draft.ingredients.map((i) => ({ ...i, grams: parseDecimal(i.rawGrams) }));
    const valid = ingredients.filter((i) => i.grams && i.grams > 0);
    const total = valid.length ? batchTotal(valid.map((i) => ({ rawGrams: i.grams!, per100g: i }))) : null;

    const takePhoto = async (from: 'camera' | 'library') => {
        const uri = await pickRecipePhoto(from);
        if (!uri) return;
        if (draft.photoUri !== originalPhoto) deleteRecipePhoto(draft.photoUri);
        draft.setPhotoUri(uri);
    };

    const save = () => {
        if (!draft.name.trim() || valid.length === 0 || valid.length !== ingredients.length) return setError(t('recipeEdit.errorRequired'));
        const input = { name: draft.name, notes: draft.notes, freezes: draft.freezes, photoUri: draft.photoUri, ingredients: valid.map((i) => ({ foodId: i.foodId, rawGrams: i.grams! })) };
        let id = draft.id;
        if (id) updateRecipe(db, id, input);
        else id = createRecipe(db, input);
        if (originalPhoto && originalPhoto !== draft.photoUri) deleteRecipePhoto(originalPhoto);
        draft.reset();
        router.replace({ pathname: '/receta/[id]', params: { id } });
    };

    const freezeOptions: { value: Freezes | 'none'; label: string }[] = [...FREEZES.map((f) => ({ value: f, label: t(`freezes.${f}`) })), { value: 'none', label: t('freezes.none') }];

    return (
        <Screen pushed footer={<Button label={t('recipeEdit.save')} onPress={save} />}>
            <Header title={draft.id ? t('recipeEdit.editTitle') : t('recipeEdit.newTitle')} />
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('batchNew.name')} placeholder={t('recipeEdit.namePlaceholder')} value={draft.name} onChangeText={draft.setName} />
            </View>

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

            <IngredientEditor draft={draft} target="recipe" />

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
                <Field label={t('recipeEdit.notes')} placeholder={t('recipeEdit.notesPlaceholder')} value={draft.notes} onChangeText={draft.setNotes} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
            </View>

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
