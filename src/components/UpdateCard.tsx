import { Linking, StyleProp, View, ViewStyle } from 'react-native';
import { t } from '../i18n';
import { plainNotes, type Release } from '../sources/updates';
import { spacing, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';

/**
 * A newer version is out: what changed and a button that opens the APK in
 * the browser. Android then asks the user to confirm the install, as always.
 * With `onDismiss` (Today) it can be closed until the next version.
 */
export function UpdateCard({ release, onDismiss, style }: { release: Release; onDismiss?: () => void; style?: StyleProp<ViewStyle> }) {
    const { colors } = useTheme();
    const notes = plainNotes(release.notes);
    return (
        <Card style={[{ gap: spacing.s, backgroundColor: colors.primarySoft, borderWidth: 0 }, style]}>
            <AppText variant="heading" style={{ color: colors.text }}>
                {t('update.available', { version: release.version })}
            </AppText>
            {notes ? (
                <AppText variant="caption" numberOfLines={5}>
                    {notes}
                </AppText>
            ) : null}
            <AppText variant="caption" secondary>
                {t('update.howTo')}
            </AppText>
            <View style={{ flexDirection: 'row', gap: spacing.s }}>
                <Button label={t('update.download')} style={{ flex: 1 }} onPress={() => Linking.openURL(release.downloadUrl)} />
                {onDismiss ? <Button label={t('update.later')} kind="quiet" onPress={onDismiss} /> : null}
            </View>
            {onDismiss ? null : <Button label={t('update.seeAll')} kind="quiet" onPress={() => Linking.openURL(release.pageUrl)} />}
        </Card>
    );
}
