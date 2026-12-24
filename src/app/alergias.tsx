import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { AllergenGrid } from '../components/AllergenGrid';
import { allergenNames } from '../components/allergenLabels';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { ALLERGENS, type Allergen } from '../domain/allergens/allergens';
import { t } from '../i18n';
import { getUserAllergies, saveUserAllergies } from '../repositories/allergens';
import { getProfile } from '../repositories/profile';
import { spacing } from '../theme/theme';

/**
 * Which of the 14 the user is allergic to. With `setup` it is the first step
 * of a new user (then comes the profile), asked once also to who updates; from
 * Profile it changes the answer and which ones warn of traces. "None" is an
 * answer of its own, always at the bottom.
 */
export default function Allergies() {
    const setup = useLocalSearchParams<{ setup?: string }>().setup === '1';
    // Read once: the screen is a form over what was there when it opened.
    const [saved] = useState(() => getUserAllergies(db));
    const [isNew] = useState(() => !getProfile(db)?.sex);
    const [mine, setMine] = useState<Allergen[]>(() => saved.allergens.map((a) => a.allergen));
    const [noTraces, setNoTraces] = useState<Allergen[]>(() => saved.allergens.filter((a) => !a.traces).map((a) => a.allergen));

    const toggle = (list: Allergen[], a: Allergen) => (list.includes(a) ? list.filter((x) => x !== a) : [...list, a]);
    const chosen = ALLERGENS.filter((a) => mine.includes(a));

    const store = (allergens: readonly Allergen[]) => {
        saveUserAllergies(
            db,
            allergens.map((allergen) => ({ allergen, traces: !noTraces.includes(allergen) })),
        );
        if (setup && isNew) router.dismissTo('/perfil');
        else router.back();
    };
    const confirm = (allergens: readonly Allergen[]) =>
        Alert.alert(allergens.length ? t('allergies.sureTitle') : t('allergies.sureNoneTitle'), allergens.length ? t('allergies.sureBody', { names: allergenNames(allergens) }) : t('allergies.sureNoneBody'), [
            { text: t('allergies.sureNo'), style: 'cancel' },
            { text: t('allergies.sureYes'), onPress: () => store(allergens) },
        ]);

    return (
        <Screen
            pushed
            footer={
                <View style={{ gap: spacing.s }}>
                    {chosen.length ? <Button label={setup ? t('allergies.continue', { n: chosen.length }) : t('allergies.save')} onPress={() => confirm(chosen)} /> : null}
                    <Button label={t('allergies.none')} kind={chosen.length ? 'quiet' : 'main'} onPress={() => confirm([])} />
                </View>
            }
        >
            {setup ? (
                <View>
                    {isNew ? (
                        <AppText variant="caption" secondary>
                            {t('allergies.step')}
                        </AppText>
                    ) : null}
                    <AppText variant="title">{t('allergies.question')}</AppText>
                </View>
            ) : (
                <Header title={t('allergies.title')} />
            )}
            <AppText variant="caption" secondary>
                {t('allergies.hint')}
            </AppText>
            <AllergenGrid marks={Object.fromEntries(mine.map((a) => [a, 'on' as const]))} onPress={(a) => setMine((list) => toggle(list, a))} />
            {!setup && chosen.length ? (
                <View style={{ gap: spacing.s }}>
                    <AppText variant="heading">{t('allergies.traces')}</AppText>
                    <AppText variant="caption" secondary>
                        {t('allergies.tracesHint')}
                    </AppText>
                    {chosen.map((a) => (
                        <View key={a} style={{ gap: spacing.xs }}>
                            <AppText variant="label">{t(`allergen.${a}`)}</AppText>
                            <Chips<'on' | 'off'>
                                options={[
                                    { value: 'on', label: t('allergies.tracesOn') },
                                    { value: 'off', label: t('allergies.tracesOff') },
                                ]}
                                value={noTraces.includes(a) ? 'off' : 'on'}
                                onChange={(v) => setNoTraces((list) => (v === 'off' ? [...list.filter((x) => x !== a), a] : list.filter((x) => x !== a)))}
                            />
                        </View>
                    ))}
                </View>
            ) : null}
            <AppText variant="caption" secondary>
                {t('allergies.only14')}
            </AppText>
        </Screen>
    );
}
