import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { confirmAllergens } from '../components/confirmAllergens';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { linkSameFood } from '../components/linkPurchase';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { FOOD_BARCODE_TYPES, isValidBarcode, normalizeBarcode } from '../domain/nutrition/barcode';
import { pickFood } from '../domain/nutrition/pickedFood';
import { t } from '../i18n';
import { checkFoods } from '../repositories/allergens';
import { findFoodByBarcode } from '../repositories/foods';
import { addToDraft, type FoodTarget } from '../store/batchDraft';
import { usePurchaseLink } from '../store/purchaseLink';
import { radius, spacing, useTheme } from '../theme/theme';

/**
 * Reads the barcode of a pack. From Add it goes on to ask what the product
 * is for (to cook, by default); from a batch or recipe it becomes an ingredient. A product scanned before is found on the
 * phone; a new one is looked up in Open Food Facts on the next screen.
 * The code can also be typed, for a crumpled label or a phone without a camera.
 */
export default function Scan() {
    const params = useLocalSearchParams<{ for?: FoodTarget; date?: string; meal?: string }>();
    const when = params.date ? { date: params.date, meal: params.meal } : {};
    const target: FoodTarget = params.for ?? 'log';
    const { colors } = useTheme();
    const [permission, requestPermission] = useCameraPermissions();
    const [typed, setTyped] = useState('');
    const [error, setError] = useState<string | null>(null);
    // The camera reports the same code many times a second: act once, and only
    // when two reads in a row agree, so a misread of a small or curved code
    // (which can still pass the check digit) does not open the wrong product.
    const handled = useRef(false);
    const lastRead = useRef<string | null>(null);

    // Not this one: the camera is ready for another pack.
    const readAgain = () => {
        handled.current = false;
        lastRead.current = null;
    };

    const open = (raw: string) => {
        const code = normalizeBarcode(raw);
        if (!isValidBarcode(code)) return setError(t('scan.invalid'));
        handled.current = true;
        const known = findFoodByBarcode(db, code);
        if (!known) return router.replace({ pathname: '/alimento-nuevo', params: { barcode: code, for: target, ...when } });
        if (target === 'choose') return router.replace({ pathname: '/escaneado', params: { foodId: known.id } });
        if (target === 'quick') return router.replace({ pathname: '/lote-rapido', params: { foodId: known.id } });
        if (target === 'log') return router.replace({ pathname: '/registrar', params: { foodId: known.id, ...when } });
        if (target === 'link') {
            const { item, use } = usePurchaseLink.getState();
            if (!item) return router.back();
            return linkSameFood(item, known.id, use, () => router.back(), readAgain);
        }
        confirmAllergens(
            checkFoods(db, [known.id]),
            known.name,
            () => {
                addToDraft(target, pickFood(known));
                router.back();
            },
            readAgain,
        );
    };

    const onScanned = (result: BarcodeScanningResult) => {
        if (handled.current) return;
        const code = normalizeBarcode(result.data);
        if (!isValidBarcode(code)) return;
        if (lastRead.current === code) open(code);
        else lastRead.current = code;
    };

    return (
        <Screen pushed footer={<Button label={t('scan.search')} kind="quiet" disabled={!typed.trim()} onPress={() => open(typed)} />}>
            <Header title={t('scan.title')} />
            {permission?.granted ? (
                <View style={{ height: 300, borderRadius: radius.l, overflow: 'hidden', backgroundColor: colors.line }}>
                    <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: [...FOOD_BARCODE_TYPES] }} onBarcodeScanned={onScanned} />
                    <View pointerEvents="none" style={{ position: 'absolute', left: '10%', right: '10%', top: '38%', height: '24%', borderRadius: radius.m, borderWidth: 3, borderColor: colors.primaryFill }} />
                </View>
            ) : (
                <Card style={{ gap: spacing.m }}>
                    <AppText>{t('scan.permission')}</AppText>
                    {permission?.canAskAgain === false ? (
                        <AppText variant="caption" secondary>
                            {t('scan.permissionDenied')}
                        </AppText>
                    ) : (
                        <Button label={t('scan.allow')} onPress={requestPermission} />
                    )}
                </Card>
            )}
            <AppText variant="caption" secondary>
                {t('scan.hint')}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s }}>
                <Field
                    label={t('scan.typeCode')}
                    keyboardType="number-pad"
                    value={typed}
                    onChangeText={(text) => {
                        setTyped(text);
                        setError(null);
                    }}
                    placeholder="8410000000000"
                    error={error}
                    returnKeyType="search"
                    onSubmitEditing={() => open(typed)}
                />
            </View>
        </Screen>
    );
}
