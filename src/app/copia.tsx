import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BackupError, pickBackup, restoreBackup, saveBackup, setLastBackup, shareBackup, undoBackup, useLastBackup } from '../backup/backup';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { dateTimeLabel } from '../components/dayName';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { t } from '../i18n';
import { type Backup, summarize } from '../repositories/backup';
import { showDialog } from '../store/dialog';
import { spacing } from '../theme/theme';

/** Makes a copy of everything in the app as a file, and puts one back. */
export default function BackupScreen() {
    const last = useLastBackup((s) => s.at);
    const [busy, setBusy] = useState(false);
    const [justSaved, setJustSaved] = useState(false);
    const [previous, setPrevious] = useState<Backup | null>(null);
    useEffect(() => {
        void undoBackup().then(setPrevious);
    }, []);

    /** One job at a time; whatever goes wrong is told, never swallowed. */
    const run = async (job: () => Promise<void>) => {
        setBusy(true);
        setJustSaved(false);
        try {
            await job();
        } catch (e) {
            showDialog(t('backup.errorTitle'), t(`backup.error.${e instanceof BackupError ? e.problem : 'other'}`));
        }
        setBusy(false);
    };

    const share = async () => {
        const at = await shareBackup(db);
        showDialog(t('backup.sentTitle'), t('backup.sentBody'), [
            { text: t('backup.sentNo'), style: 'cancel' },
            { text: t('backup.sentYes'), onPress: () => setLastBackup(at) },
        ]);
    };

    const confirmRestore = (backup: Backup) =>
        showDialog(t('backup.confirmTitle'), t('backup.confirmBody', { date: dateTimeLabel(backup.createdAt), ...summarize(backup.tables) }), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('backup.confirm'), style: 'destructive', onPress: () => void run(() => restoreBackup(db, backup)) },
        ]);

    return (
        <Screen pushed>
            <Header title={t('backup.title')} />
            <AppText>{t('backup.what')}</AppText>

            <AppText variant="heading">{t('backup.make')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <Button label={t(busy ? 'backup.working' : 'backup.share')} disabled={busy} onPress={() => void run(share)} />
                <AppText variant="caption" secondary>
                    {t('backup.shareHint')}
                </AppText>
            </View>
            <View style={{ gap: spacing.xs }}>
                <Button label={t(justSaved ? 'backup.saved' : 'backup.save')} kind="quiet" disabled={busy} onPress={() => void run(async () => setJustSaved(await saveBackup(db)))} />
                <AppText variant="caption" secondary>
                    {t('backup.saveHint')}
                </AppText>
            </View>
            <AppText variant="caption" secondary>
                {last ? t('backup.last', { date: dateTimeLabel(last) }) : t('backup.never')} {t('backup.privacy')}
            </AppText>

            <AppText variant="heading">{t('backup.restore')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <Button
                    label={t('backup.pick')}
                    kind="quiet"
                    disabled={busy}
                    onPress={() =>
                        void run(async () => {
                            const backup = await pickBackup();
                            if (backup) confirmRestore(backup);
                        })
                    }
                />
                <AppText variant="caption" secondary>
                    {t('backup.restoreHint')}
                </AppText>
            </View>
            {previous ? (
                <View style={{ gap: spacing.xs }}>
                    <Button label={t('backup.undo')} kind="quiet" disabled={busy} onPress={() => confirmRestore(previous)} />
                    <AppText variant="caption" secondary>
                        {t('backup.undoHint')}
                    </AppText>
                </View>
            ) : null}
        </Screen>
    );
}
