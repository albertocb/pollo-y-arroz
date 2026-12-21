import { View } from 'react-native';
import { t } from '../i18n';
import type { VersionStatus as Status } from '../sources/updates';
import { spacing, useTheme } from '../theme/theme';
import { AppText } from './AppText';

/** "Versión 0.4.1" and, below, whether it is the latest one and when that was checked. */
export function VersionStatus({ installed, status }: { installed: string | null; status: Status }) {
    const { colors } = useTheme();
    const line =
        status.kind === 'new'
            ? { text: t('update.statusNew', { version: status.version }), color: colors.primaryText }
            : status.kind === 'latest'
              ? { text: `${t('update.statusLatest')} · ${checkedWhen(status.daysAgo)}`, color: colors.onTargetText }
              : { text: t('update.statusUnknown'), color: colors.textSecondary };
    return (
        <View style={{ gap: spacing.xs }} accessible>
            <AppText variant="label">{t('update.installed', { version: installed ?? '?' })}</AppText>
            <AppText variant="caption" style={{ color: line.color }}>
                {line.text}
            </AppText>
        </View>
    );
}

function checkedWhen(daysAgo: number): string {
    if (daysAgo === 0) return t('update.checkedToday');
    if (daysAgo === 1) return t('update.checkedYesterday');
    return t('update.checkedDaysAgo', { days: daysAgo });
}
