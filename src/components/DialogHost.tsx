import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { closeDialog, useDialogs, type DialogButton } from '../store/dialog';
import { radius, spacing, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Button } from './Button';

const KIND = { default: 'main', cancel: 'quiet', destructive: 'danger' } as const;

/**
 * Draws the dialog asked for with `showDialog`, over whatever screen is open.
 * Mounted once, in the root layout. Buttons are stacked so long labels and
 * large text fit, with the way back always at the bottom.
 */
export function DialogHost() {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const dialog = useDialogs((s) => s.queue[0]);
    if (!dialog) return null;

    const { id, title, message, options } = dialog;
    const buttons: DialogButton[] = dialog.buttons.length ? dialog.buttons : [{ text: t('common.ok') }];
    const ordered = [...buttons.filter((b) => b.style !== 'cancel'), ...buttons.filter((b) => b.style === 'cancel')];
    const dismiss = () => {
        if (options.cancelable) closeDialog(id, options.onDismiss);
    };

    return (
        <Modal transparent visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={dismiss}>
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.xl, paddingTop: insets.top + spacing.m, paddingBottom: insets.bottom + spacing.m }}>
                <Pressable testID="dialog-backdrop" accessible={false} onPress={dismiss} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.scrim }} />
                <View
                    accessibilityViewIsModal
                    style={{ width: '100%', maxWidth: 420, maxHeight: '100%', backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: radius.xl, padding: spacing.l, gap: spacing.m }}
                >
                    <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: spacing.s }}>
                        <AppText variant="heading" accessibilityRole="header" style={{ fontSize: 18 }}>
                            {title}
                        </AppText>
                        {message ? <AppText>{message}</AppText> : null}
                    </ScrollView>
                    <View style={{ gap: spacing.s }}>
                        {ordered.map((b) => (
                            <Button key={b.text} filled label={b.text} kind={KIND[b.style ?? 'default']} onPress={() => closeDialog(id, b.onPress)} />
                        ))}
                    </View>
                </View>
            </View>
        </Modal>
    );
}
