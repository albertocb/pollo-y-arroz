import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { useDbQuery } from '../../db/useDbQuery';
import { formatNumber } from '../../domain/common/numbers';
import { per100gCooked, rounded } from '../../domain/nutrition/batch';
import { t } from '../../i18n';
import { listActiveBatches, type BatchWithLeft } from '../../repositories/batches';
import { leftLabel } from '../../components/batchLabels';
import { radius, spacing, useTheme } from '../../theme/theme';

export default function Batches() {
    const batches = useDbQuery(listActiveBatches);
    return (
        <Screen>
            <AppText variant="title">{t('batches.title')}</AppText>
            {batches.length === 0 ? (
                <Card>
                    <AppText secondary>{t('batches.empty')}</AppText>
                </Card>
            ) : (
                batches.map((b) => <BatchCard key={b.id} batch={b} />)
            )}
            <Button label={t('batches.new')} onPress={() => router.push('/lote-nuevo')} />
        </Screen>
    );
}

function BatchCard({ batch }: { batch: BatchWithLeft }) {
    const { colors } = useTheme();
    const per100 = rounded(per100gCooked(batch, batch.cookedGrams));
    const left = batch.cookedGrams > 0 ? batch.leftGrams / batch.cookedGrams : 0;
    return (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/lote/[id]', params: { id: batch.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Card style={{ gap: spacing.s }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.s }}>
                    <AppText variant="heading" style={{ flex: 1 }}>
                        {batch.name}
                    </AppText>
                    <AppText variant="label" style={{ color: colors.onTargetText }}>
                        {leftLabel(batch)}
                    </AppText>
                </View>
                <View style={{ height: 8, borderRadius: radius.round, backgroundColor: colors.onTargetSoft, overflow: 'hidden' }}>
                    <View style={{ width: `${left * 100}%`, height: '100%', borderRadius: radius.round, backgroundColor: colors.onTargetFill }} />
                </View>
                <AppText variant="caption" secondary>
                    {t('common.kcalPer100', { kcal: formatNumber(per100.kcal), protein: per100.protein })}
                </AppText>
            </Card>
        </Pressable>
    );
}
