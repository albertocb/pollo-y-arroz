import { alerts, type Finding, warnedFoods } from '../domain/allergens/allergens';
import { t } from '../i18n';
import { showDialog } from '../store/dialog';
import { alertLines } from './allergenLabels';

/**
 * Asks before adding or logging something with an allergen the user has. It
 * never forbids it: it may be for someone else, or already eaten, and a diary
 * with gaps spoils the maintenance estimate.
 */
export function confirmAllergens(findings: readonly Finding[], name: string, go: () => void, onCancel?: () => void): void {
    const found = alerts(findings);
    if (found.length === 0) return go();
    // A batch or a meal says which ingredient it is; a food alone would only repeat its own name.
    const dish = found.some((f) => warnedFoods(f).some((x) => x.name.trim() !== name.trim()));
    const body = alertLines(found, dish).join('\n');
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
