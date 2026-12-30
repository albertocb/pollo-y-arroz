import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AllergenNotice } from '../../components/AllergenNotice';
import { FreezeBadge } from '../../components/FreezeBadge';
import { Header } from '../../components/Header';
import { quantityText } from '../../components/recipeLabels';
import { Screen } from '../../components/Screen';
import { Paper } from '../../components/sheet/Paper';
import { SheetButton } from '../../components/sheet/SheetButton';
import { SheetText, StageTitle } from '../../components/sheet/SheetText';
import { db } from '../../db/client';
import { useDbQuery } from '../../db/useDbQuery';
import { formatNumber } from '../../domain/common/numbers';
import { countedLines, partOf, type RecipeLine } from '../../domain/recipes/lines';
import { endsInUnit } from '../../domain/recipes/parseLine';
import { goesAfter, perServing, range, rangeText, totalMinutes } from '../../domain/recipes/summary';
import { t } from '../../i18n';
import { deleteRecipePhoto } from '../../media/recipePhotos';
import { checkFoods } from '../../repositories/allergens';
import { deleteRecipe, getRecipe, type RecipeDetail, type RecipeStage } from '../../repositories/recipes';
import { useBatchDraft, useRecipeDraft } from '../../store/batchDraft';
import { showDialog } from '../../store/dialog';
import { FixedTheme, lightTheme, sheet, spacing, TOUCH_TARGET } from '../../theme/theme';

const dmy = (date: string) => date.split('-').reverse().join('/');
const to = () => t('sheet.to');

/** The recipe as a sheet of a kitchen notebook: one page to read while cooking. It is paper, so it stays light in dark mode. */
export default function RecipeSheet() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const recipe = useDbQuery((d) => getRecipe(d, Number(id)));
    const findings = useDbQuery((d) => (recipe ? checkFoods(d, recipe.ingredients.map(partOf)) : []));
    if (!recipe) return <Screen pushed><Header title={t('recipes.title')} /></Screen>;

    const last = recipe.lastBatch;
    const servings = range(recipe.servingsMin, recipe.servingsMax);
    const cook = () => {
        // A range of servings does not say how many containers will come out.
        const portions = last?.portions ?? (servings && servings.min === servings.max ? servings.min : null);
        useBatchDraft.getState().startFromRecipe({ id: recipe.id, name: recipe.name, portions, ingredients: recipe.ingredients });
        router.push('/lote-nuevo');
    };
    const edit = () => {
        useRecipeDraft.getState().load(recipe);
        router.push('/receta-editar');
    };
    const confirmDelete = () =>
        showDialog(t('recipe.deleteTitle', { name: recipe.name }), t('recipe.deleteBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('common.delete'),
                style: 'destructive',
                onPress: () => {
                    deleteRecipe(db, recipe.id);
                    deleteRecipePhoto(recipe.photoUri);
                    router.back();
                },
            },
        ]);

    const groups: { stage: number | null; lines: RecipeLine[] }[] = [null, ...recipe.stages.keys()].map((stage) => ({ stage, lines: recipe.ingredients.filter((i) => i.stage === stage) })).filter((g) => g.lines.length);
    const written = (s: RecipeStage) => !!(s.instructions || s.minutesMin != null || s.doneWhen);

    return (
        <FixedTheme value={lightTheme}>
            <StatusBar style="dark" />
            <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: sheet.background }}>
                <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
                    <Paper>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginLeft: spacing.xs - sheet.left, marginRight: spacing.xs - sheet.right }}>
                            <PenIcon icon="arrow-back" label={t('common.back')} onPress={() => router.back()} />
                            <PenIcon icon="pencil" label={t('recipe.edit')} onPress={edit} />
                        </View>
                        <View style={{ gap: spacing.m, paddingBottom: spacing.xxl }}>
                            <SheetText variant="title" accessibilityRole="header">
                                {recipe.name}
                            </SheetText>
                            <Summary recipe={recipe} />
                            {recipe.photoUri ? <Photo uri={recipe.photoUri} /> : null}
                            <AllergenNotice findings={findings} />

                            <Section title={t('sheet.ingredients')}>
                                {groups.map((g) => (
                                    <View key={g.stage ?? 'none'} style={{ gap: spacing.xs }}>
                                        {g.stage == null ? null : <StageTitle name={recipe.stages[g.stage].name} index={g.stage} />}
                                        {g.lines.map((line, n) => (
                                            <Ingredient key={n} line={line} />
                                        ))}
                                    </View>
                                ))}
                            </Section>

                            {recipe.stages.some(written) ? (
                                <Section title={t('sheet.howTo')}>
                                    {recipe.stages.map((s, n) => (
                                        <Step key={n} stage={s} index={n} />
                                    ))}
                                </Section>
                            ) : null}

                            {recipe.notes ? (
                                <Section title={t('sheet.notes')}>
                                    <SheetText>{recipe.notes}</SheetText>
                                </Section>
                            ) : null}

                            <View style={{ gap: spacing.s, marginTop: spacing.s }}>
                                {last ? <SheetText>{t(recipe.timesCooked === 1 ? 'recipe.timesCookedOne' : 'recipe.timesCooked', { n: recipe.timesCooked, date: dmy(last.cookedOn) })}</SheetText> : null}
                                <SheetButton label={t('recipe.cook')} marked onPress={cook} />
                                {last ? <SheetButton label={t('recipe.lastBatch')} onPress={() => router.push({ pathname: '/lote/[id]', params: { id: last.id } })} /> : null}
                                <SheetButton label={t('recipe.edit')} onPress={edit} />
                                <SheetButton label={t('common.delete')} danger onPress={confirmDelete} />
                            </View>
                        </View>
                    </Paper>
                </ScrollView>
            </SafeAreaView>
        </FixedTheme>
    );
}

function PenIcon({ icon, label, onPress }: { icon: 'arrow-back' | 'pencil'; label: string; onPress: () => void }) {
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon} size={24} color={sheet.ink} />
        </Pressable>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <View style={{ gap: spacing.s, marginTop: spacing.s }}>
            <SheetText variant="section" accessibilityRole="header">
                {title}
            </SheetText>
            <View style={{ gap: spacing.m }}>{children}</View>
        </View>
    );
}

/** Servings, minutes, calories, tins and oven: only what the recipe says. */
function Summary({ recipe }: { recipe: RecipeDetail }) {
    const servings = range(recipe.servingsMin, recipe.servingsMax);
    const minutes = totalMinutes(recipe.stages);
    const counted = countedLines(recipe.ingredients);
    const per = servings ?? { min: 1, max: 1 };
    const amount = (key: 'kcal' | 'protein' | 'carbs' | 'fat') => rangeText(perServing(recipe.total, per, key), to());
    const main = [
        servings ? (servings.max === 1 ? t('sheet.servingsOne') : t('sheet.servings', { n: rangeText(servings, to()) })) : null,
        minutes ? t('sheet.minutes', { n: rangeText(minutes, to()) }) : null,
        counted.length ? t(servings ? 'sheet.kcalPerServing' : 'sheet.kcalTotal', { n: amount('kcal') }) : null,
    ].filter(Boolean);
    const cm = recipe.tinCm == null ? null : formatNumber(recipe.tinCm, recipe.tinCm % 1 ? 1 : 0);
    const tins = recipe.tins == null ? null : recipe.tins === 1 ? t('sheet.tinsOne') : t('sheet.tins', { n: recipe.tins });
    const { ovenC: c, ovenFanC: fan } = recipe;
    const kit = [
        tins && cm ? t('sheet.tinsOf', { tins, cm }) : (tins ?? (cm ? t('sheet.tinOf', { cm }) : null)),
        c && fan ? t('sheet.ovenBoth', { c, fan }) : c ? t('sheet.oven', { c }) : fan ? t('sheet.ovenFan', { c: fan }) : null,
    ].filter(Boolean);
    return (
        <View style={{ gap: spacing.xs }}>
            {main.length ? <SheetText variant="strong">{main.join(' · ')}</SheetText> : null}
            {counted.length ? <SheetText>{t('sheet.macros', { protein: amount('protein'), carbs: amount('carbs'), fat: amount('fat') })}</SheetText> : null}
            {kit.length ? <SheetText>{kit.join(' · ')}</SheetText> : null}
            {counted.length && counted.length < recipe.ingredients.length ? <SheetText>{t('sheet.notCounted')}</SheetText> : null}
            <FreezeBadge freezes={recipe.freezes} />
        </View>
    );
}

/** A photo stuck on the page: white frame, soft shadow, a little crooked. */
function Photo({ uri }: { uri: string }) {
    return (
        <View style={{ padding: 8, paddingBottom: 20, marginVertical: spacing.s, backgroundColor: sheet.photoFrame, transform: [{ rotate: '-1.2deg' }], elevation: 4, shadowColor: sheet.ink, shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } }}>
            <Image source={{ uri }} accessibilityIgnoresInvertColors style={{ width: '100%', aspectRatio: 4 / 3, backgroundColor: sheet.grid }} />
        </View>
    );
}

/** "600 g garbanzos, remojados", with the amount in bold before it. */
function Ingredient({ line }: { line: RecipeLine }) {
    const quantity = quantityText(line);
    const after = line.rawGrams == null && goesAfter(quantity);
    const name = quantity && !after ? line.name.charAt(0).toLowerCase() + line.name.slice(1) : line.name;
    const said = quantity && !after && endsInUnit(line.measure) ? t('sheet.of', { name }) : name;
    const rest = [said, line.format, after ? quantity : null].filter(Boolean).join(', ');
    return (
        <SheetText>
            {quantity && !after ? <SheetText variant="strong">{`${quantity} `}</SheetText> : null}
            {rest}
            {line.optional ? ` (${t('line.optional')})` : ''}
        </SheetText>
    );
}

function Step({ stage, index }: { stage: RecipeStage; index: number }) {
    const minutes = range(stage.minutesMin, stage.minutesMax);
    const time = [minutes ? t('sheet.minutes', { n: rangeText(minutes, to()) }) : null, stage.unattended ? t('sheet.unattended') : null].filter(Boolean).join(' · ');
    return (
        <View style={{ gap: spacing.xs }}>
            <StageTitle name={stage.name} index={index} />
            {time ? <SheetText variant="strong">{time}</SheetText> : null}
            {stage.instructions ? <SheetText>{stage.instructions}</SheetText> : null}
            {stage.doneWhen ? <SheetText variant="strong">{t('sheet.doneWhen', { sign: stage.doneWhen })}</SheetText> : null}
        </View>
    );
}
