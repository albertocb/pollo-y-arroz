import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { lineProblem, untouched, type DraftStage } from '../domain/recipes/draft';
import { t } from '../i18n';
import { useRecipeDraft } from '../store/batchDraft';
import { showDialog } from '../store/dialog';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { Check } from './Check';
import { Field } from './Field';
import { draftQuantity } from './recipeLabels';
import { RecipeLines, type IndexedLine } from './RecipeLines';

/** Opens the screen where ingredients are written one after another, into this stage. */
export function addIngredientsTo(stage: number | null): void {
    useRecipeDraft.getState().setActiveStage(stage);
    router.push('/receta-ingredientes');
}

/** One stage of the recipe being written: closed, a summary; open, everything it can have. */
export function StageEditor({ stage, number, count, open, onOpen }: { stage: DraftStage; number: number; count: number; open: boolean; onOpen: () => void }) {
    const { colors } = useTheme();
    const draft = useRecipeDraft();
    const lines: IndexedLine[] = draft.ingredients.map((line, index) => ({ line, index })).filter(({ line }) => line.stage === stage.key);
    const name = stage.name.trim() || t('recipeEdit.stageUnnamed', { n: number });
    const minutes = [stage.minutesMin.trim(), stage.minutesMax.trim()].filter(Boolean).join('–');
    const summary = [minutes ? t('sheet.minutes', { n: minutes }) : null, stage.unattended ? t('sheet.unattended') : null, lines.map(({ line }) => [draftQuantity(line), line.name].filter(Boolean).join(' ')).join(', ') || stage.instructions.trim()].filter(Boolean).join(' · ');
    const missing = lines.some(({ line }) => lineProblem(line));

    const remove = () => {
        const go = () => draft.removeStage(stage.key);
        if (untouched({ stages: [stage], ingredients: draft.ingredients })) return go();
        showDialog(t('recipeEdit.removeStageTitle', { name }), t('recipeEdit.removeStageBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('recipeEdit.removeStage'), style: 'destructive', onPress: go },
        ]);
    };

    return (
        <Card style={{ paddingVertical: spacing.xs, gap: spacing.s }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onOpen} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s, minHeight: TOUCH_TARGET + 8 }}>
                <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="heading">{`${number}. ${name}`}</AppText>
                    {!open && summary ? (
                        <AppText variant="caption" secondary numberOfLines={2}>
                            {summary}
                        </AppText>
                    ) : null}
                    {!open && missing ? (
                        <AppText variant="caption" style={{ color: colors.overText }}>
                            {t('line.missingGrams')}
                        </AppText>
                    ) : null}
                </View>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
            </Pressable>
            {open ? (
                <View style={{ gap: spacing.m, paddingBottom: spacing.m }}>
                    {lines.length ? (
                        <View>
                            <RecipeLines lines={lines} />
                        </View>
                    ) : null}
                    <Button label={t('recipeEdit.addIngredients')} kind="quiet" onPress={() => addIngredientsTo(stage.key)} />
                    <View style={{ flexDirection: 'row' }}>
                        <Field label={t('recipeEdit.instructions')} placeholder={t('recipeEdit.instructionsPlaceholder')} value={stage.instructions} onChangeText={(instructions) => draft.setStage(stage.key, { instructions })} multiline style={{ minHeight: 80, paddingVertical: spacing.s, textAlignVertical: 'top' }} />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.m }}>
                        <Field label={t('recipeEdit.minutes')} keyboardType="number-pad" value={stage.minutesMin} onChangeText={(minutesMin) => draft.setStage(stage.key, { minutesMin })} placeholder="10" />
                        <Field label={t('recipeEdit.upTo')} keyboardType="number-pad" value={stage.minutesMax} onChangeText={(minutesMax) => draft.setStage(stage.key, { minutesMax })} placeholder="15" />
                    </View>
                    <Check label={t('recipeEdit.unattended')} checked={stage.unattended} onToggle={() => draft.setStage(stage.key, { unattended: !stage.unattended })} />
                    <View style={{ flexDirection: 'row' }}>
                        <Field label={t('recipeEdit.doneWhen')} placeholder={t('recipeEdit.doneWhenPlaceholder')} value={stage.doneWhen} onChangeText={(doneWhen) => draft.setStage(stage.key, { doneWhen })} />
                    </View>
                    <View style={{ flexDirection: 'row' }}>
                        <Field label={t('recipeEdit.stageName')} value={stage.name} onChangeText={(text) => draft.setStage(stage.key, { name: text })} placeholder={name} />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s }}>
                        <IconButton icon="arrow-up" label={t('recipeEdit.moveUp', { name })} disabled={number === 1} onPress={() => draft.moveStage(stage.key, -1)} />
                        <IconButton icon="arrow-down" label={t('recipeEdit.moveDown', { name })} disabled={number === count} onPress={() => draft.moveStage(stage.key, 1)} />
                        <Button label={t('recipeEdit.removeStage')} kind="danger" style={{ flex: 1 }} onPress={remove} />
                    </View>
                </View>
            ) : null}
        </Card>
    );
}

function IconButton({ icon, label, disabled, onPress }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; disabled: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
            <Ionicons name={icon} size={22} color={colors.text} />
        </Pressable>
    );
}
