import { formatNumber } from '../domain/common/numbers';
import { rounded, type Nutrients } from '../domain/nutrition/batch';
import { t } from '../i18n';
import { useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Card } from './Card';

/** Nutrients with honest rounding: kcal to 10, grams to 1. */
export function NutrientsCard({ title, n }: { title: string; n: Nutrients }) {
    const { colors } = useTheme();
    const r = rounded(n);
    return (
        <Card style={{ backgroundColor: colors.primarySoft, borderWidth: 0, gap: 2 }}>
            <AppText variant="label" secondary>
                {title}
            </AppText>
            <AppText variant="title" style={{ fontVariant: ['tabular-nums'] }}>
                {formatNumber(r.kcal)} kcal
            </AppText>
            <AppText variant="caption" secondary>
                {t('common.macros', { protein: r.protein, carbs: r.carbs, fat: r.fat })}
            </AppText>
            <AppText variant="caption" secondary>
                {t(r.fiberPartial ? 'common.fiberAtLeast' : 'common.fiber', { fiber: r.fiber })}
            </AppText>
        </Card>
    );
}
