import { t } from '../i18n';
import type { MessageKey } from '../i18n';
import { AppText } from './AppText';
import { Card } from './Card';
import { Screen } from './Screen';

export function Placeholder({ title, subtitle }: { title: MessageKey; subtitle: MessageKey }) {
    return (
        <Screen>
            <AppText variant="title">{t(title)}</AppText>
            <Card>
                <AppText variant="heading">{t('placeholder.soon')}</AppText>
                <AppText secondary>{t(subtitle)}</AppText>
            </Card>
        </Screen>
    );
}
