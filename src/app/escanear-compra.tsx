import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AllergenNotice } from '../components/AllergenNotice';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { confirmAllergens } from '../components/confirmAllergens';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { Divider, ListRow } from '../components/ListRow';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { FOOD_BARCODE_TYPES, isValidBarcode, normalizeBarcode } from '../domain/nutrition/barcode';
import { t } from '../i18n';
import { checkFoods } from '../repositories/allergens';
import { findFoodByBarcode } from '../repositories/foods';
import { addToShopping, listShopping } from '../repositories/shopping';
import { radius, spacing, useTheme } from '../theme/theme';

/** Time between two reads, to move the camera to the next pack: the camera reports one code many times a second. */
const PAUSE_MS = 1500;

/**
 * The weekly shop, scanned one pack after another without leaving the
 * camera. A product scanned before goes straight onto the list; a new one
 * opens its form once (Open Food Facts or the label) and comes back here.
 * Nothing is logged as eaten: the list is offered when picking ingredients.
 */
export default function ScanShop() {
    const { colors } = useTheme();
    const focused = useIsFocused();
    const [permission, requestPermission] = useCameraPermissions();
    const [typed, setTyped] = useState('');
    const [error, setError] = useState<string | null>(null);
    // Started when the screen opened: what this session added, shown under the camera.
    const [since] = useState(() => new Date().toISOString());
    const busyUntil = useRef(0);
    const scanned = useDbQuery((d) => listShopping(d).filter((i) => i.addedAt >= since));
    // The last one scanned, also when it was new and saved on its own form.
    const last = scanned[0]?.name ?? null;
    const findings = useDbQuery((d) => (scanned[0] ? checkFoods(d, [scanned[0].id]) : []));
    // While a warning is on screen the camera must not read the next pack behind it.
    const asking = useRef(false);

    const take = (raw: string): boolean => {
        const code = normalizeBarcode(raw);
        if (!isValidBarcode(code)) return false;
        busyUntil.current = Date.now() + PAUSE_MS;
        const known = findFoodByBarcode(db, code);
        if (!known) {
            router.push({ pathname: '/alimento-nuevo', params: { barcode: code, for: 'shopping' } });
            return true;
        }
        asking.current = true;
        const done = () => {
            asking.current = false;
            busyUntil.current = Date.now() + PAUSE_MS;
        };
        confirmAllergens(
            checkFoods(db, [known.id]),
            known.name,
            () => {
                done();
                addToShopping(db, known.id);
            },
            done,
        );
        return true;
    };

    const onScanned = (result: BarcodeScanningResult) => {
        if (!focused || asking.current || Date.now() < busyUntil.current) return;
        take(result.data);
    };

    const typeCode = () => {
        if (!take(typed)) return setError(t('scan.invalid'));
        setTyped('');
        setError(null);
    };

    return (
        <Screen pushed footer={<Button label={t('shopScan.done')} onPress={() => router.back()} />}>
            <Header title={t('shopScan.title')} />
            {permission?.granted ? (
                <View style={{ height: 260, borderRadius: radius.l, overflow: 'hidden', backgroundColor: colors.line }}>
                    {focused ? <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: [...FOOD_BARCODE_TYPES] }} onBarcodeScanned={onScanned} /> : null}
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
            {last ? (
                <Card style={{ backgroundColor: colors.onTargetSoft, borderWidth: 0 }}>
                    <AppText variant="heading" accessibilityLiveRegion="polite">
                        {t('shopScan.added', { name: last })}
                    </AppText>
                </Card>
            ) : (
                <AppText variant="caption" secondary>
                    {t('shopScan.hint')}
                </AppText>
            )}
            <AllergenNotice findings={findings} foodId={scanned[0]?.id} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s }}>
                <Field
                    label={t('scan.typeCode')}
                    keyboardType="number-pad"
                    value={typed}
                    onChangeText={(text) => {
                        setTyped(text);
                        setError(null);
                    }}
                    placeholder="5000000000000"
                    error={error}
                    returnKeyType="done"
                    onSubmitEditing={typeCode}
                />
            </View>
            {typed.trim() ? <Button label={t('shopScan.addCode')} kind="quiet" onPress={typeCode} /> : null}

            {scanned.length > 0 ? (
                <>
                    <AppText variant="heading">{t('shopScan.thisTime', { n: scanned.length })}</AppText>
                    <Card style={{ paddingVertical: 4 }}>
                        {scanned.map((f, i) => (
                            <View key={f.id}>
                                {i > 0 ? <Divider /> : null}
                                <ListRow title={f.name} detail={f.brand ?? undefined} />
                            </View>
                        ))}
                    </Card>
                </>
            ) : null}
        </Screen>
    );
}
