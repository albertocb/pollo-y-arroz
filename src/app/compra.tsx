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
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { t } from '../i18n';
import { checkEach } from '../repositories/allergens';
import { clearShopping, listShopping, removeFromShopping } from '../repositories/shopping';
import { showDialog } from '../store/dialog';
import { radius, TOUCH_TARGET, useTheme } from '../theme/theme';

/**
 * What the weekly shop bought to cook and no batch has used yet. A food
 * leaves on its own when a batch uses it; here it can also be taken off by
 * hand (eaten as it was, given away, thrown out).
 */
export default function Shop() {
    const { colors } = useTheme();
    const items = useDbQuery(listShopping);
    const allergens = useDbQuery((d) => checkEach(d, items.map((f) => f.id)));
    const confirmClear = () =>
        showDialog(t('shop.clearTitle'), t('shop.clearBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('shop.clear'), style: 'destructive', onPress: () => clearShopping(db) },
        ]);

    return (
        <Screen pushed footer={<Button label={t('shop.scan')} onPress={() => router.push('/escanear-compra')} />}>
            <Header title={t('shop.title')} />
            <AppText variant="caption" secondary>
                {t('shop.hint')}
            </AppText>
            {items.length === 0 ? (
                <Card>
                    <AppText secondary>{t('shop.empty')}</AppText>
                </Card>
            ) : (
                <Card style={{ paddingVertical: 4 }}>
                    {items.map((f, i) => (
                        <View key={f.id}>
                            {i > 0 ? <Divider /> : null}
                            <ListRow
                                title={f.name}
                                detail={foodDetail(f)}
                                warning={alertLabel(allergens.get(f.id))}
                                onPress={allergens.size ? () => router.push({ pathname: '/etiqueta', params: { foodId: f.id } }) : undefined}
                                accessibilityHint={allergens.size ? t('allergens.review') : undefined}
                                right={
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={t('shop.remove', { name: f.name })}
                                        onPress={() => removeFromShopping(db, [f.id])}
                                        style={({ pressed }) => ({ width: TOUCH_TARGET, height: TOUCH_TARGET, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
                                    >
                                        <Ionicons name="close" size={22} color={colors.textSecondary} />
                                    </Pressable>
                                }
                            />
                        </View>
                    ))}
                </Card>
            )}
            {items.length > 0 ? <Button label={t('shop.clear')} kind="quiet" onPress={confirmClear} /> : null}
        </Screen>
    );
}
