import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { AllergenNotice } from '../components/AllergenNotice';
import { AmountField } from '../components/AmountField';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Check } from '../components/Check';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { useDbQuery } from '../db/useDbQuery';
import { draftPart } from '../domain/recipes/draft';
import { t } from '../i18n';
import { checkFoods } from '../repositories/allergens';
import { useRecipeDraft } from '../store/batchDraft';
import { spacing, useTheme } from '../theme/theme';

const NO_STAGE = 0;

/** Everything about one ingredient of the recipe being written: its grams and how it is written. */
export default function RecipeLineScreen() {
    const { colors } = useTheme();
    const index = Number(useLocalSearchParams<{ index: string }>().index);
    const draft = useRecipeDraft();
    const line = draft.ingredients[index];
    const findings = useDbQuery((d) => (line ? checkFoods(d, [draftPart(line)]) : []));
    if (!line) return <Screen pushed><Header title={t('line.name')} /></Screen>;

    const set = (change: Parameters<typeof draft.setLine>[1]) => draft.setLine(index, change);
    const loose = line.foodId == null;
    const remove = () => {
        router.back();
        draft.removeLine(index);
    };

    return (
        <Screen pushed footer={<Button label={t('line.done')} onPress={() => router.back()} />}>
            <Header title={line.name || t('line.name')} />
            {loose ? (
                <View style={{ gap: spacing.xs }}>
                    <View style={{ flexDirection: 'row' }}>
                        <Field label={t('line.name')} value={line.name} onChangeText={(name) => set({ name })} />
                    </View>
                    <AppText variant="caption" secondary>
                        {t('line.textHint')}
                    </AppText>
                </View>
            ) : (
                <View style={{ gap: spacing.xs }}>
                    <View style={{ flexDirection: 'row' }}>
                        <AmountField label={t('line.grams')} density={line.density} unit={line.unit ?? 'g'} onUnit={(unit) => draft.setLineUnit(index, unit)} value={line.rawGrams} onChangeText={(rawGrams) => set({ rawGrams, typed: true, unweighed: false })} />
                    </View>
                    {line.state === 'cooked' ? (
                        <AppText variant="caption" style={{ color: colors.overText }}>
                            {t('batchNew.notRaw')}
                        </AppText>
                    ) : null}
                    <Check label={t('line.unweighed')} checked={!!line.unweighed} onToggle={() => set(line.unweighed ? { unweighed: false } : { unweighed: true, rawGrams: '', estimated: false })} />
                    {line.unweighed ? null : <Check label={t('line.estimated')} checked={!!line.estimated} onToggle={() => set({ estimated: !line.estimated })} />}
                </View>
            )}
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('line.measure')} placeholder={t('line.measurePlaceholder')} value={line.measure ?? ''} onChangeText={(measure) => set({ measure })} />
            </View>
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('line.format')} placeholder={t('line.formatPlaceholder')} value={line.format ?? ''} onChangeText={(format) => set({ format })} />
            </View>
            <Check label={t('line.isOptional')} checked={!!line.optional} onToggle={() => set({ optional: !line.optional })} />
            {draft.stages.length ? (
                <View style={{ gap: spacing.xs }}>
                    <AppText variant="label" secondary>
                        {t('line.stage')}
                    </AppText>
                    <Chips
                        options={[...draft.stages.map((s, n) => ({ value: s.key, label: s.name.trim() || t('recipeEdit.stageUnnamed', { n: n + 1 }) })), { value: NO_STAGE, label: t('line.noStage') }]}
                        value={line.stage ?? NO_STAGE}
                        onChange={(key) => set({ stage: key === NO_STAGE ? null : key })}
                    />
                </View>
            ) : null}
            <AllergenNotice findings={findings} foodId={loose ? undefined : line.foodId} />
            <Button label={t('common.delete')} kind="danger" onPress={remove} />
        </Screen>
    );
}
