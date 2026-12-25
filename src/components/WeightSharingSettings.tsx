import { useState } from 'react';
import { View } from 'react-native';
import { db } from '../db/client';
import { t } from '../i18n';
import { hasHealthConnect, openHealthConnectSettings } from '../sharing/healthConnect';
import { turnOffWeightSharing, turnOnWeightSharing, useWeightSharing } from '../sharing/weight';
import { showDialog } from '../store/dialog';
import { spacing, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Chips } from './Chips';

/** Whether the weight goes through Health Connect, to weigh in once for every app. */
export function WeightSharingSettings() {
    const { colors } = useTheme();
    const enabled = useWeightSharing((s) => s.since != null);
    const missingAccess = useWeightSharing((s) => s.missingAccess);
    const [busy, setBusy] = useState(false);
    if (!hasHealthConnect()) return null;

    const turnOn = () => {
        if (busy) return;
        setBusy(true);
        turnOnWeightSharing(db)
            .catch(() => 'unavailable' as const)
            .then((result) => {
                setBusy(false);
                if (result === 'denied') {
                    showDialog(t('weightSharing.title'), t('weightSharing.denied'), [
                        { text: t('common.cancel'), style: 'cancel' },
                        { text: t('weightSharing.open'), onPress: openHealthConnectSettings },
                    ]);
                } else if (result !== 'on') showDialog(t('weightSharing.title'), t(`weightSharing.${result}`));
            });
    };

    return (
        <>
            <AppText variant="heading">{t('weightSharing.title')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <Chips<'on' | 'off'>
                    options={[
                        { value: 'on', label: t('sharing.on') },
                        { value: 'off', label: t('sharing.off') },
                    ]}
                    value={enabled ? 'on' : 'off'}
                    onChange={(v) => (v === 'on' ? turnOn() : turnOffWeightSharing())}
                />
                {enabled && missingAccess ? (
                    <>
                        <AppText variant="caption" style={{ color: colors.overText }}>
                            {t('weightSharing.missingAccess')}
                        </AppText>
                        <Button label={t('weightSharing.open')} kind="quiet" onPress={openHealthConnectSettings} />
                    </>
                ) : null}
                <AppText variant="caption" secondary>
                    {t('weightSharing.hint')}
                </AppText>
            </View>
        </>
    );
}
