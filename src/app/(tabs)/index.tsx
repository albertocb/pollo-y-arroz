import { View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { MacroBar } from '../../components/MacroBar';
import { ProgressRing } from '../../components/ProgressRing';
import { Screen } from '../../components/Screen';
import { t } from '../../i18n';
import { spacing, useTheme } from '../../theme/theme';

// Sample figures until logging exists (v0.1): they only show the layout.
const SAMPLE = { target: 2600, eaten: 1430, protein: [92, 160], carbs: [150, 320], fat: [40, 75] } as const;

export default function Today() {
    const { colors } = useTheme();
    const left = SAMPLE.target - SAMPLE.eaten;
    return (
        <Screen>
            <AppText variant="title">{t('tab.today')}</AppText>
            <Card style={{ alignItems: 'center', gap: spacing.m }}>
                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                    <ProgressRing progress={SAMPLE.eaten / SAMPLE.target} />
                    <View style={{ position: 'absolute', alignItems: 'center' }}>
                        <AppText variant="display">{Math.round(left / 10) * 10}</AppText>
                        <AppText secondary>{t('today.remaining')}</AppText>
                    </View>
                </View>
            </Card>
            <Card style={{ gap: spacing.m }}>
                <MacroBar label={t('today.protein')} eaten={SAMPLE.protein[0]} target={SAMPLE.protein[1]} color={colors.protein} />
                <MacroBar label={t('today.carbs')} eaten={SAMPLE.carbs[0]} target={SAMPLE.carbs[1]} color={colors.carbs} />
                <MacroBar label={t('today.fat')} eaten={SAMPLE.fat[0]} target={SAMPLE.fat[1]} color={colors.fat} />
            </Card>
        </Screen>
    );
}
