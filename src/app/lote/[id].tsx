import { router, useLocalSearchParams } from 'expo-router';
import { Alert, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { leftLabel } from '../../components/batchLabels';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Header } from '../../components/Header';
import { Divider, ListRow } from '../../components/ListRow';
import { NutrientsCard } from '../../components/NutrientsCard';
import { Screen } from '../../components/Screen';
import { db } from '../../db/client';
import { useDbQuery } from '../../db/useDbQuery';
import { formatNumber } from '../../domain/common/numbers';
import { per100gCooked, portionByFraction } from '../../domain/nutrition/batch';
import { t } from '../../i18n';
import { finishBatch, getBatch } from '../../repositories/batches';
import { spacing } from '../../theme/theme';

export default function BatchDetail() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const batch = useDbQuery((d) => getBatch(d, Number(id)));
    if (!batch) return <Screen pushed><Header title={t('batches.title')} /></Screen>;

    const [y, m, d] = batch.cookedOn.split('-');
    const confirmFinish = () =>
        Alert.alert(t('batch.finish'), t('batch.finishBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('batch.finish'),
                onPress: () => {
                    finishBatch(db, batch.id);
                    router.back();
                },
            },
        ]);

    return (
        <Screen pushed footer={batch.leftGrams > 0 ? <Button label={t('batch.eat')} onPress={() => router.push({ pathname: '/registrar', params: { batchId: batch.id } })} /> : undefined}>
            <Header title={batch.name} />
            <AppText secondary>
                {t('batch.cookedOn', { date: `${d}/${m}/${y}` })} · {leftLabel(batch)}
            </AppText>
            {batch.portions ? <NutrientsCard title={t('batch.perPortion')} n={portionByFraction(batch, batch.portions)} /> : null}
            <NutrientsCard title={t('batch.per100')} n={per100gCooked(batch, batch.cookedGrams)} />
            <Card style={{ paddingVertical: 4 }}>
                <AppText variant="heading" style={{ paddingTop: spacing.s }}>
                    {t('batch.ingredients')}
                </AppText>
                {batch.ingredients.map((i, n) => (
                    <View key={n}>
                        {n > 0 ? <Divider /> : null}
                        <ListRow title={i.name} right={<AppText variant="label" style={{ fontVariant: ['tabular-nums'] }}>{formatNumber(i.rawGrams)} g</AppText>} />
                    </View>
                ))}
            </Card>
            <NutrientsCard title={t('batch.whole', { grams: formatNumber(batch.cookedGrams) })} n={batch} />
            <Button label={t('batch.finish')} kind="quiet" onPress={confirmFinish} />
        </Screen>
    );
}
