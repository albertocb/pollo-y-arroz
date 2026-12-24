import { formatNumber } from '../domain/common/numbers';
import { t } from '../i18n';
import type { BatchWithLeft } from '../repositories/batches';

/** "Quedan 3 de 5 tuppers", or the grams left when it was not split into containers. */
export function leftLabel(b: BatchWithLeft): string {
    if (b.portions && b.leftPortions != null) return t(b.portions === 1 ? 'batches.leftOfOne' : 'batches.leftPortions', { n: formatNumber(b.leftPortions, b.leftPortions % 1 ? 1 : 0), total: b.portions });
    return t('batches.left', { grams: formatNumber(b.leftGrams) });
}
