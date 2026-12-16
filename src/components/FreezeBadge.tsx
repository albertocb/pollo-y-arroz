import { t } from '../i18n';
import type { Freezes } from '../repositories/recipes';
import { radius, spacing, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { View } from 'react-native';

/** "Congela bien / regular / mal", on a soft fill that matches how well. */
export function FreezeBadge({ freezes }: { freezes: Freezes | null | undefined }) {
    const { colors } = useTheme();
    if (!freezes) return null;
    const tone = {
        well: { bg: colors.onTargetSoft, fg: colors.onTargetText },
        ok: { bg: colors.primarySoft, fg: colors.primaryText },
        poorly: { bg: colors.accentSoft, fg: colors.accentText },
    }[freezes];
    return (
        <View style={{ alignSelf: 'flex-start', paddingHorizontal: spacing.s + 2, paddingVertical: 4, borderRadius: radius.round, backgroundColor: tone.bg }}>
            <AppText variant="label" style={{ color: tone.fg }}>
                {t(`freezes.${freezes}`)}
            </AppText>
        </View>
    );
}
