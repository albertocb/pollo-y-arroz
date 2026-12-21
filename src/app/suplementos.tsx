import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { amountsLabel } from '../components/intakeLabels';
import { Divider, ListRow } from '../components/ListRow';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { INTAKE_KINDS } from '../db/schema';
import { useDbQuery } from '../db/useDbQuery';
import { formatNumber, parseDecimal } from '../domain/common/numbers';
import { CAFFEINE_LIMIT_MG, waterTarget } from '../domain/intake/intake';
import { t } from '../i18n';
import { foodNameOf, listIntakeItems, saveIntakeGoals } from '../repositories/intakes';
import { getProfile } from '../repositories/profile';
import { spacing } from '../theme/theme';

/** The drinks and supplements with a button on Today, and the water and caffeine goals. */
export default function Supplements() {
    const items = useDbQuery((d) => listIntakeItems(d).map((item) => ({ item, food: foodNameOf(d, item) })));
    return (
        <Screen pushed>
            <Header title={t('supplements.title')} />
            {items.length > 0 ? (
                <Card style={{ paddingVertical: 4 }}>
                    {items.map(({ item, food }, i) => (
                        <View key={item.id}>
                            {i > 0 ? <Divider /> : null}
                            <ListRow
                                title={item.name}
                                detail={[amountsLabel(item), food && `${formatNumber(item.foodGrams ?? 0)} g ${food}`].filter(Boolean).join(' · ')}
                                onPress={() => router.push({ pathname: '/suplemento', params: { id: item.id } })}
                            />
                        </View>
                    ))}
                </Card>
            ) : (
                <AppText secondary>{t('supplements.empty')}</AppText>
            )}
            <AppText variant="heading">{t('supplements.add')}</AppText>
            <Card style={{ paddingVertical: 4 }}>
                {INTAKE_KINDS.map((kind, i) => (
                    <View key={kind}>
                        {i > 0 ? <Divider /> : null}
                        <ListRow title={t(`intakeKind.${kind}`)} detail={kind === 'caffeine' ? t('supplements.caffeineDetail') : undefined} onPress={() => router.push({ pathname: '/suplemento', params: { kind } })} />
                    </View>
                ))}
            </Card>
            <Goals />
            <AppText variant="caption" secondary>
                {t('supplements.disclaimer')}
            </AppText>
        </Screen>
    );
}

function Goals() {
    const profile = useDbQuery(getProfile);
    const show = (n: number | null | undefined) => (n == null ? '' : String(Math.round(n)));
    const [water, setWater] = useState(show(profile?.waterTargetMl));
    const [caffeine, setCaffeine] = useState(show(profile?.caffeineLimitMg));
    const [justSaved, setJustSaved] = useState(false);
    // Empty goes back to the default; what cannot be used is an error.
    const waterMl = water.trim() ? parseDecimal(water) : null;
    const caffeineMg = caffeine.trim() ? parseDecimal(caffeine) : null;
    const waterError = !!water.trim() && !(waterMl != null && waterMl >= 500 && waterMl <= 6000);
    const caffeineError = !!caffeine.trim() && !(caffeineMg != null && caffeineMg > 0 && caffeineMg <= CAFFEINE_LIMIT_MG);
    const edit = (set: (v: string) => void) => (v: string) => {
        set(v);
        setJustSaved(false);
    };
    return (
        <>
            <AppText variant="heading">{t('goals.title')}</AppText>
            <View style={{ flexDirection: 'row', gap: spacing.m }}>
                <Field label={t('goals.water')} suffix="ml" numeric value={water} onChangeText={edit(setWater)} placeholder={String(waterTarget(profile?.sex))} error={waterError ? t('goals.errorWater') : null} />
                <Field label={t('goals.caffeine', { max: CAFFEINE_LIMIT_MG })} suffix="mg" numeric value={caffeine} onChangeText={edit(setCaffeine)} placeholder={String(CAFFEINE_LIMIT_MG)} error={caffeineError ? t('goals.errorCaffeine', { max: CAFFEINE_LIMIT_MG }) : null} />
            </View>
            <AppText variant="caption" secondary>
                {t('goals.hint')}
            </AppText>
            <Button
                label={t(justSaved ? 'profile.saved' : 'goals.save')}
                kind="quiet"
                disabled={waterError || caffeineError}
                onPress={() => {
                    saveIntakeGoals(db, { waterTargetMl: waterMl, caffeineLimitMg: caffeineMg });
                    setJustSaved(true);
                }}
            />
        </>
    );
}
