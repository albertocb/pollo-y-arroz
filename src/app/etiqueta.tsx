import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AllergenGrid } from '../components/AllergenGrid';
import { allergenNames } from '../components/allergenLabels';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { ALLERGENS, type Allergen } from '../domain/allergens/allergens';
import { t } from '../i18n';
import { foodChecks, saveLabel } from '../repositories/allergens';
import { showDialog } from '../store/dialog';

type Marks = Partial<Record<Allergen, 'contains' | 'may_contain'>>;

/**
 * Goes through a pack's label once: each tap turns an allergen into
 * "contains", "may contain" and back. It is the only way for the app to say
 * that a food does not declare one, so it asks before saving.
 */
export default function Label() {
    const foodId = Number(useLocalSearchParams<{ foodId: string }>().foodId);
    const [food] = useState(() => foodChecks(db, [foodId])[0]);
    // What a bundled food is made of by nature cannot be taken off.
    const byNature = food.generic?.contains ?? [];
    const [marks, setMarks] = useState<Marks>(() => ({
        ...Object.fromEntries(food.facts.flatMap((f) => (f.presence === 'not_declared' ? [] : [[f.allergen, f.presence]]))),
        ...Object.fromEntries(byNature.map((a) => [a, 'contains'])),
    }));
    const fromOff = food.facts.some((f) => f.source === 'off');

    const next = (a: Allergen) =>
        setMarks((m) => {
            const { [a]: now, ...rest } = m;
            if (now === 'may_contain') return rest;
            return { ...m, [a]: now === 'contains' ? 'may_contain' : 'contains' };
        });
    const marked = (presence: 'contains' | 'may_contain') => allergenNames(ALLERGENS.filter((a) => marks[a] === presence)) || t('label.nothing');

    const save = () =>
        showDialog(t('label.sureTitle'), t('label.sureBody', { contains: marked('contains'), traces: marked('may_contain') }), [
            { text: t('allergies.sureNo'), style: 'cancel' },
            {
                text: t('label.sureYes'),
                onPress: () => {
                    saveLabel(db, foodId, marks);
                    router.back();
                },
            },
        ]);

    return (
        <Screen pushed footer={<Button label={t('label.save')} onPress={save} />}>
            <Header title={food.name} />
            <AppText>{t('label.how')}</AppText>
            <AppText variant="caption" secondary>
                {t('label.taps')}
            </AppText>
            {fromOff ? (
                <AppText variant="caption" secondary>
                    {t('label.fromOff')}
                </AppText>
            ) : null}
            <AllergenGrid marks={marks} onPress={next} locked={byNature} />
        </Screen>
    );
}
