import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { formatNumber } from '../domain/common/numbers';
import { t } from '../i18n';
import { photoFile, takeLabelPhoto } from '../media/labelPhotos';
import { missingValues, sendContribution, type LabelPer, type LabelValues, type PackLanguage, type PhotoKind, type SendResult } from '../sources/offContribute';
import { OFF_SIGN_UP_URL, OFF_STAGING, productPageUrl } from '../sources/openFoodFacts';
import { useContribution, type ContributionDraft } from '../store/contribution';
import { forgetOffAccount, loadOffAccount, newOffAccount, saveOffAccount } from '../store/offAccount';
import { INSTALLED_VERSION } from '../store/updates';
import { radius, spacing, useTheme } from '../theme/theme';

type Failure = Exclude<SendResult['kind'], 'sent'>;
type Photos = Partial<Record<PhotoKind, string>>;
const UNITS: Record<keyof LabelValues, string> = { kcal: 'kcal', protein: 'g', carbs: 'g', fat: 'g', fiber: 'g' };

/** Shows what will be published on Open Food Facts and sends it when the user says so. */
export default function Contribute() {
    const draft = useContribution((s) => s.draft);
    if (!draft) return <Screen pushed><Header title={t('contribute.title')} /></Screen>;
    return <ContributeForm draft={draft} />;
}

function ContributeForm({ draft }: { draft: ContributionDraft }) {
    const { colors } = useTheme();
    const { barcode, current } = draft;
    const [name, setName] = useState(current?.name || draft.name);
    // Packs are bought in the United Kingdom unless the user says otherwise.
    const [language, setLanguage] = useState<PackLanguage>('en');
    const [per, setPer] = useState<LabelPer>('100g');
    const [photos, setPhotos] = useState<Photos>({});
    const [account, setAccount] = useState(loadOffAccount);
    const [user, setUser] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);

    const values = missingValues(draft.values, current);
    // A page that exists has its front photo already: another one would take its place.
    const photoKinds: PhotoKind[] = current ? ['nutrition'] : ['front', 'nutrition'];

    const takePhoto = async (kind: PhotoKind) => {
        setError(null);
        try {
            const uri = await takeLabelPhoto();
            if (uri) setPhotos((p) => ({ ...p, [kind]: uri }));
        } catch {
            setError(t('contribute.photoError'));
        }
    };

    const removePhoto = (kind: PhotoKind) => setPhotos((p) => ({ ...p, [kind]: undefined }));

    const removeAccount = async () => {
        await forgetOffAccount();
        setAccount(null);
    };

    const fail = (kind: Failure) => setError(t(`contribute.result.${kind}`));

    const send = async () => {
        if (!name.trim()) return setError(t('contribute.errorName'));
        const taken = photoKinds.flatMap((kind) => (photos[kind] ? [{ kind, file: photoFile(photos[kind]) }] : []));
        if (!values.length && !taken.length) return setError(t('contribute.errorNothing'));
        if (!account && (!user.trim() || user.includes('@') || !password)) return setError(t('contribute.errorAccount'));
        const signedBy = account ?? newOffAccount(user, password);
        setError(null);
        setBusy(true);
        const result = await sendContribution({ barcode, name, brand: draft.brand, packGrams: draft.packGrams, language, per, values: draft.values }, taken, signedBy, INSTALLED_VERSION);
        setBusy(false);
        if (result.kind === 'bad_login') {
            if (account) await removeAccount();
            setUser(signedBy.user);
            setPassword('');
            return fail('bad_login');
        }
        // Kept only once Open Food Facts has accepted it.
        if (!account && (result.kind === 'sent' || result.kind === 'photos_failed')) {
            saveOffAccount(signedBy);
            setAccount(signedBy);
        }
        if (result.kind === 'photos_failed') setPhotos((p) => Object.fromEntries(result.failed.map((kind) => [kind, p[kind]])));
        if (result.kind !== 'sent') return fail(result.kind);
        useContribution.getState().markSent(barcode);
        setDone(true);
    };

    if (done) {
        return (
            <Screen pushed footer={<Button label={t('contribute.backToFood')} onPress={() => router.back()} />}>
                <Header title={t('contribute.title')} />
                <Card style={{ gap: spacing.s, backgroundColor: colors.onTargetSoft, borderWidth: 0 }}>
                    <AppText variant="heading" accessibilityLiveRegion="polite">
                        {t('contribute.done')}
                    </AppText>
                    <AppText>{t('contribute.notSaved')}</AppText>
                </Card>
                <Button label={t('contribute.view')} kind="quiet" onPress={() => Linking.openURL(productPageUrl(barcode))} />
            </Screen>
        );
    }

    return (
        <Screen
            pushed
            footer={
                // Next to the button: at the end of the page it could be out of sight.
                <View style={{ gap: spacing.s }}>
                    {error ? (
                        <AppText accessibilityLiveRegion="polite" style={{ color: colors.overText }}>
                            {error}
                        </AppText>
                    ) : null}
                    <Button label={t(busy ? 'contribute.sending' : 'contribute.send')} disabled={busy} onPress={() => void send()} />
                </View>
            }
        >
            <Header title={t('contribute.title')} />
            <Card style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('scan.code', { code: barcode })}
                </AppText>
                <AppText>{t(current ? 'contribute.existing' : 'contribute.new')}</AppText>
                {OFF_STAGING ? <AppText variant="caption">{t('contribute.staging')}</AppText> : null}
            </Card>

            {current?.name ? (
                <AppText variant="heading">{current.name}</AppText>
            ) : (
                <View style={{ flexDirection: 'row' }}>
                    <Field label={t('contribute.name')} value={name} onChangeText={setName} />
                </View>
            )}
            {draft.brand && !current?.brand ? (
                <AppText secondary>
                    {t('food.brand')}: {draft.brand}
                </AppText>
            ) : null}
            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('contribute.language')}
                </AppText>
                <Chips<PackLanguage> options={(['en', 'es'] as const).map((l) => ({ value: l, label: t(`contribute.lang.${l}`) }))} value={language} onChange={setLanguage} />
            </View>

            <Card style={{ gap: spacing.s }}>
                <AppText variant="heading">{t('contribute.values')}</AppText>
                {values.length ? (
                    <>
                        <AppText variant="label" secondary>
                            {t('contribute.per')}
                        </AppText>
                        <Chips<LabelPer>
                            options={[
                                { value: '100g', label: '100 g' },
                                { value: '100ml', label: '100 ml' },
                            ]}
                            value={per}
                            onChange={setPer}
                        />
                        {values.map((key) => {
                            const n = draft.values[key]!;
                            return (
                                <View key={key} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                    <AppText>{t(`food.${key}`)}</AppText>
                                    <AppText>
                                        {formatNumber(n, n % 1 ? Math.min(2, String(n).split('.')[1]?.length ?? 0) : 0)} {UNITS[key]}
                                    </AppText>
                                </View>
                            );
                        })}
                        <AppText variant="caption" secondary>
                            {t('contribute.checkValues')}
                        </AppText>
                    </>
                ) : (
                    <AppText secondary>{t('contribute.noValues')}</AppText>
                )}
            </Card>

            <Card style={{ gap: spacing.m }}>
                <View>
                    <AppText variant="heading">{t('contribute.photos')}</AppText>
                    <AppText variant="caption" secondary>
                        {t('contribute.photosHint')}
                    </AppText>
                </View>
                {photoKinds.map((kind) =>
                    photos[kind] ? (
                        <View key={kind} style={{ gap: spacing.s }}>
                            <AppText variant="label" secondary>
                                {t(`contribute.photo.${kind}`)}
                            </AppText>
                            <Image source={{ uri: photos[kind] }} accessibilityLabel={t(`contribute.photo.${kind}`)} resizeMode="contain" style={{ height: 180, borderRadius: radius.m, backgroundColor: colors.line }} />
                            <View style={{ flexDirection: 'row', gap: spacing.s }}>
                                <Button label={t('contribute.retake')} kind="quiet" disabled={busy} style={{ flex: 1 }} onPress={() => void takePhoto(kind)} />
                                <Button label={t('contribute.removePhoto')} kind="quiet" disabled={busy} style={{ flex: 1 }} onPress={() => removePhoto(kind)} />
                            </View>
                        </View>
                    ) : (
                        <Button key={kind} label={t(`contribute.photo.${kind}`)} kind="quiet" disabled={busy} onPress={() => void takePhoto(kind)} />
                    ),
                )}
            </Card>

            <Card style={{ gap: spacing.m }}>
                <AppText variant="heading">{t('contribute.account')}</AppText>
                {account ? (
                    <>
                        <AppText>{t('contribute.signedAs', { user: account.user })}</AppText>
                        <Button label={t('contribute.changeAccount')} kind="quiet" disabled={busy} onPress={() => void removeAccount()} />
                    </>
                ) : (
                    <>
                        <AppText variant="caption" secondary>
                            {t('contribute.accountHint')}
                        </AppText>
                        <View style={{ flexDirection: 'row' }}>
                            <Field label={t('contribute.user')} value={user} onChangeText={setUser} autoCapitalize="none" autoCorrect={false} autoComplete="username" />
                        </View>
                        <View style={{ flexDirection: 'row' }}>
                            <Field label={t('contribute.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" />
                        </View>
                        <Button label={t('contribute.signUp')} kind="quiet" onPress={() => Linking.openURL(OFF_SIGN_UP_URL)} />
                    </>
                )}
            </Card>

            <AppText variant="caption" secondary>
                {t('contribute.public')}
            </AppText>
        </Screen>
    );
}
