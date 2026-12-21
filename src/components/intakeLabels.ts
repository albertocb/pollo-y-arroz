import { formatNumber } from '../domain/common/numbers';
import { ugToIu, type Amounts } from '../domain/intake/intake';
import { t } from '../i18n';

const n = (value: number) => formatNumber(value, Math.round(value * 10) % 10 ? 1 : 0);

/** "250 ml · 107 mg cafeína": what a dose gives, leaving out what is unknown. */
export function amountsLabel(a: Amounts): string {
    const parts: string[] = [];
    if (a.waterMl != null) parts.push(`${n(a.waterMl)} ml`);
    if (a.caffeineMg != null) parts.push(t('intake.amount.caffeine', { n: n(a.caffeineMg) }));
    if (a.creatineG != null) parts.push(t('intake.amount.creatine', { n: n(a.creatineG) }));
    if (a.collagenG != null) parts.push(t('intake.amount.collagen', { n: n(a.collagenG) }));
    if (a.vitaminCMg != null) parts.push(t('intake.amount.vitaminC', { n: n(a.vitaminCMg) }));
    if (a.vitaminDUg != null) parts.push(t('intake.amount.vitaminD', { n: n(a.vitaminDUg), iu: formatNumber(ugToIu(a.vitaminDUg)) }));
    return parts.join(' · ');
}
