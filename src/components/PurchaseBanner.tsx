import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useDbQuery } from '../db/useDbQuery';
import { t } from '../i18n';
import { listPending } from '../repositories/purchases';
import { usePurchases } from '../sharing/buenRollo';
import { spacing, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Card } from './Card';

/** Says there is a shop from Buen Rollo to go through. Nothing at all when there is none, or without that app. */
export function PurchaseBanner() {
    const { colors } = useTheme();
    const { products, purchases } = usePurchases();
    const shops = useDbQuery((d) => listPending(d, products, purchases));
    if (shops.length === 0) return null;
    const n = shops.reduce((sum, s) => sum + s.items.length, 0);
    const names = [...new Set(shops.map((s) => s.supermarketName))].join(', ');
    return (
        <Pressable accessibilityRole="button" onPress={() => router.push('/revisar-compra')} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.m, backgroundColor: colors.primarySoft, borderWidth: 0 }}>
                <Ionicons name="receipt-outline" size={26} color={colors.primaryText} />
                <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="heading">{t('receipt.banner', { shop: names })}</AppText>
                    <AppText variant="caption" secondary>
                        {n === 1 ? t('receipt.bannerOne') : t('receipt.bannerMany', { n })}
                    </AppText>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </Card>
        </Pressable>
    );
}
