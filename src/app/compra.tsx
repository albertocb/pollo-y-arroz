import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { alertLabel } from '../components/allergenLabels';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { foodDetail } from '../components/FoodList';
import { Header } from '../components/Header';
import { Divider, ListRow } from '../components/ListRow';
import { PurchaseBanner } from '../components/PurchaseBanner';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import type { ShopUse } from '../domain/shopping/purchases';
import { t } from '../i18n';
import { checkEach } from '../repositories/allergens';
import { setShopUse } from '../repositories/purchases';
import { clearShopping, listShopping, removeFromShopping } from '../repositories/shopping';
import { showDialog } from '../store/dialog';
import { radius, TOUCH_TARGET, useTheme } from '../theme/theme';

/**
 * What the weekly shop bought. What is to cook leaves on its own when a batch
 * uses it, and what is to eat, after two weeks; both can be taken off by hand
 * or moved from one to the other.
 */
export default function Shop() {
    const { colors } = useTheme();
    const items = useDbQuery((d) => listShopping(d));
    const allergens = useDbQuery((d) => checkEach(d, items.map((f) => f.id)));
    const confirmClear = () =>
        showDialog(t('shop.clearTitle'), t('shop.clearBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('shop.clear'), style: 'destructive', onPress: () => clearShopping(db) },
        ]);

    const icon = (name: 'close' | 'swap-vertical', label: string, onPress: () => void) => (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => ({ width: TOUCH_TARGET, height: TOUCH_TARGET, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
        >
            <Ionicons name={name} size={22} color={colors.textSecondary} />
        </Pressable>
    );
    const section = (title: string, use: ShopUse) => {
        const mine = items.filter((f) => f.use === use);
        if (mine.length === 0) return null;
        const other = use === 'cook' ? 'eat' : 'cook';
        return (
            <>
                <AppText variant="heading">{title}</AppText>
                <Card style={{ paddingVertical: 4 }}>
                    {mine.map((f, i) => (
                        <View key={f.id}>
                            {i > 0 ? <Divider /> : null}
                            <ListRow
                                title={f.name}
                                detail={foodDetail(f)}
                                warning={alertLabel(allergens.get(f.id))}
                                onPress={allergens.size ? () => router.push({ pathname: '/etiqueta', params: { foodId: f.id } }) : undefined}
                                accessibilityHint={allergens.size ? t('allergens.review') : undefined}
                                right={
                                    <View style={{ flexDirection: 'row' }}>
                                        {icon('swap-vertical', t(other === 'eat' ? 'shop.moveToEat' : 'shop.moveToCook', { name: f.name }), () => setShopUse(db, f.id, other))}
                                        {icon('close', t('shop.remove', { name: f.name }), () => removeFromShopping(db, [f.id]))}
                                    </View>
                                }
                            />
                        </View>
                    ))}
                </Card>
            </>
        );
    };

    return (
        <Screen pushed footer={<Button label={t('shop.scan')} onPress={() => router.push('/escanear-compra')} />}>
            <Header title={t('shop.title')} />
            <AppText variant="caption" secondary>
                {t('shop.hint')}
            </AppText>
            <PurchaseBanner />
            {items.length === 0 ? (
                <Card>
                    <AppText secondary>{t('shop.empty')}</AppText>
                </Card>
            ) : null}
            {section(t('shop.toCook'), 'cook')}
            {section(t('shop.toEat'), 'eat')}
            {items.length > 0 ? <Button label={t('shop.clear')} kind="quiet" onPress={confirmClear} /> : null}
        </Screen>
    );
}
