import { View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { MacroBar } from '../../components/MacroBar';
import { ProgressRing } from '../../components/ProgressRing';
import { Screen } from '../../components/Screen';
import { t } from '../../i18n';
import { spacing, useTheme } from '../../theme/theme';

// Sample figures until logging exists (v0.1): they only show the layout.
const SAMPLE = { target: 2100, eaten: 860, protein: [62, 140], carbs: [98, 230], fat: [31, 70] } as const;

const thousands = (n: number) => Math.round(n).toLocaleString('es-ES');

export default function Today() {
    const { colors } = useTheme();
    const left = Math.round((SAMPLE.target - SAMPLE.eaten) / 10) * 10;
    return (
        <Screen>
            <AppText variant="title">{t('tab.today')}</AppText>
            <Card tone="hero" style={{ gap: spacing.m }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View>
                        <AppText variant="label" style={{ color: colors.onFill }}>{t('today.left')}</AppText>
                        <AppText variant="display" style={{ color: colors.onFill }}>{thousands(left)}</AppText>
                        <AppText variant="heading" style={{ color: colors.onFill }}>kcal</AppText>
                    </View>
                    <ProgressRing progress={SAMPLE.eaten / SAMPLE.target} color={colors.onFill} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText variant="label" style={{ color: colors.onFill }}>{t('today.eaten')} {thousands(SAMPLE.eaten)}</AppText>
                    <AppText variant="label" style={{ color: colors.onFill }}>{t('today.target')} {thousands(SAMPLE.target)}</AppText>
                </View>
            </Card>
            <Card style={{ gap: spacing.s + 2 }}>
                <MacroBar label={t('today.protein')} eaten={SAMPLE.protein[0]} target={SAMPLE.protein[1]} color={colors.protein} track={colors.proteinTrack} />
                <MacroBar label={t('today.carbs')} eaten={SAMPLE.carbs[0]} target={SAMPLE.carbs[1]} color={colors.carbs} track={colors.carbsTrack} />
                <MacroBar label={t('today.fat')} eaten={SAMPLE.fat[0]} target={SAMPLE.fat[1]} color={colors.fat} track={colors.fatTrack} />
            </Card>
        </Screen>
    );
}
