import { alerts, type Finding } from '../domain/allergens/allergens';
import { t } from '../i18n';
import { showDialog } from '../store/dialog';
import { lines } from './allergenLabels';

/**
 * Asks before adding or logging something with an allergen the user has. It
 * never forbids it: it may be for someone else, or already eaten, and a diary
 * with gaps spoils the maintenance estimate.
 */
export function confirmAllergens(findings: readonly Finding[], name: string, go: () => void, onCancel?: () => void): void {
    const found = alerts(findings);
    if (found.length === 0) return go();
    const dish = new Set(findings.flatMap((f) => f.foods.map((x) => x.id))).size > 1;
    const body = [...lines(found, 'contains', dish), ...lines(found, 'may_contain', dish)].join('\n');
    showDialog(
        t('allergens.confirmTitle', { name }),
        `${body}\n\n${t('allergens.confirmBody')}`,
        [
            { text: t('common.cancel'), style: 'cancel', onPress: onCancel },
            { text: t('allergens.confirmGo'), style: 'destructive', onPress: go },
        ],
        { cancelable: true, onDismiss: onCancel },
    );
}
