import { useState } from 'react';
import { View } from 'react-native';
import { useDbQuery } from '../db/useDbQuery';
import { appendStages, untouched } from '../domain/recipes/draft';
import { isRecipeKind, RECIPE_KINDS } from '../domain/recipes/kinds';
import { t } from '../i18n';
import { ownKinds } from '../repositories/recipes';
import { useRecipeDraft } from '../store/batchDraft';
import { showDialog } from '../store/dialog';
import { spacing } from '../theme/theme';
import { AppText } from './AppText';
import { Chips } from './Chips';
import { Field } from './Field';
import { kindName, usualStages } from './recipeLabels';

const OTHER = '\0other';

/**
 * The kind of a recipe: picking one copies its usual stages. The user's own
 * kinds come from the recipes they already have, so there is no list to keep.
 */
export function KindPicker() {
    const draft = useRecipeDraft();
    const own = useDbQuery(ownKinds);
    const known = draft.kind == null || isRecipeKind(draft.kind) || own.some((k) => k.kind === draft.kind);
    const [writing, setWriting] = useState(!known);

    const choose = (kind: string) => {
        if (kind === OTHER) {
            setWriting(true);
            return draft.setDetails({ kind: null });
        }
        setWriting(false);
        // A second tap takes the kind off; the stages stay.
        if (kind === draft.kind) return draft.setDetails({ kind: null });
        draft.setDetails({ kind });
        const stages = isRecipeKind(kind) ? usualStages(kind) : (own.find((k) => k.kind === kind)?.stages ?? []);
        if (!stages.length) return;
        if (untouched(draft)) return draft.copyStages(stages, true);
        // The same ones, already written: nothing to ask.
        const names = (some: readonly { name: string }[]) => some.map((s) => s.name).join('\n');
        if (names(draft.stages) === names(appendStages([], stages))) return;
        showDialog(t('kind.replaceTitle'), t('kind.replaceBody', { kind: kindName(kind) }), [
            { text: t('kind.keepMine'), style: 'cancel' },
            { text: t('kind.addTheirs'), onPress: () => draft.copyStages(stages) },
        ]);
    };

    return (
        <View style={{ gap: spacing.s }}>
            <AppText variant="label" secondary>
                {t('kind.label')}
            </AppText>
            <Chips options={[...RECIPE_KINDS, ...own.map((k) => k.kind), OTHER].map((k) => ({ value: k as string, label: k === OTHER ? t('kind.other') : kindName(k) }))} value={writing ? OTHER : draft.kind} onChange={choose} />
            {writing ? (
                <View style={{ gap: spacing.xs }}>
                    <View style={{ flexDirection: 'row' }}>
                        <Field label={t('kind.otherLabel')} placeholder={t('kind.otherPlaceholder')} value={draft.kind ?? ''} onChangeText={(kind) => draft.setDetails({ kind: kind || null })} />
                    </View>
                    <AppText variant="caption" secondary>
                        {t('kind.otherHint')}
                    </AppText>
                </View>
            ) : null}
        </View>
    );
}
