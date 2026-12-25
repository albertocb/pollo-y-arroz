import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLastBackup } from '../../backup/backup';
import { allergenNames } from '../../components/allergenLabels';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chips } from '../../components/Chips';
import { dateTimeLabel } from '../../components/dayName';
import { Field } from '../../components/Field';
import { Screen } from '../../components/Screen';
import { TrainingSettings } from '../../components/TrainingSettings';
import { UpdateCard } from '../../components/UpdateCard';
import { VersionStatus } from '../../components/VersionStatus';
import { WeightSharingSettings } from '../../components/WeightSharingSettings';
import { db } from '../../db/client';
import { useDbQuery } from '../../db/useDbQuery';
import { isValidDate, typeDate } from '../../domain/common/dates';
import { formatNumber, parseDecimal } from '../../domain/common/numbers';
import type { ActivityLevel, Sex } from '../../domain/energy/bootstrap';
import { trendWeights } from '../../domain/energy/trend';
import { PHASE_RATES, type Phase } from '../../domain/targets/phases';
import { useToday } from '../../hooks/useToday';
import { t } from '../../i18n';
import { getUserAllergies } from '../../repositories/allergens';
import { getProfile, saveProfile, type Profile } from '../../repositories/profile';
import { canShare, setSharing, useSharing } from '../../sharing/earnBurn';
import { logWeighIn } from '../../sharing/weight';
import { THEME_MODES, useAppearance } from '../../store/appearance';
import { SCAN_DESTINATIONS, useScanPrefs } from '../../store/scanPrefs';
import { INSTALLED_VERSION, useAvailableUpdate, useUpdates, useVersionStatus } from '../../store/updates';
import { targetsWithData } from '../../repositories/targets';
import { listWeighIns } from '../../repositories/weighIns';
import { radius, spacing, TOUCH_TARGET, useTheme } from '../../theme/theme';

type Method = NonNullable<Profile['bodyFatMethod']>;
const PHASES: Phase[] = ['bulk', 'maintain', 'cut'];
const ACTIVITIES: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'high', 'very_high'];
const METHODS: Method[] = ['bioimpedance', 'skinfolds', 'dexa', 'visual'];
const signed = (pct: number) => `${pct > 0 ? '+' : ''}${formatNumber(pct, pct * 100 % 10 ? 2 : 1)}`;
const text = (n: number | null | undefined, decimals = 0) => (n == null ? '' : formatNumber(n, decimals));

export default function ProfileScreen() {
    const { colors } = useTheme();
    const today = useToday();
    const saved = useDbQuery(getProfile);
    const weighIns = useDbQuery(listWeighIns);
    const lastKg = weighIns.at(-1)?.kg;

    const [phase, setPhase] = useState<Phase>(saved?.phase ?? 'bulk');
    const [rate, setRate] = useState<number>(saved?.ratePctPerWeek ?? PHASE_RATES[saved?.phase ?? 'bulk'].default);
    const [sex, setSex] = useState<Sex | null>(saved?.sex ?? null);
    const [birthDate, setBirthDate] = useState(saved?.birthDate ?? '');
    const [height, setHeight] = useState(text(saved?.heightCm));
    // Null until the user types: the field follows weigh-ins saved elsewhere, and saving other data never rewrites them.
    const [typedWeight, setTypedWeight] = useState<string | null>(null);
    const weight = typedWeight ?? text(lastKg, 1);
    const [activity, setActivity] = useState<ActivityLevel | null>(saved?.activity ?? null);
    const [bodyFat, setBodyFat] = useState(text(saved?.bodyFatPct, 1));
    const [method, setMethod] = useState<Method | null>(saved?.bodyFatMethod ?? null);
    const [justSaved, setJustSaved] = useState(false);
    const [showErrors, setShowErrors] = useState(false);
    const versionStatus = useVersionStatus();
    const themeMode = useAppearance((s) => s.mode);
    const setThemeMode = useAppearance((s) => s.setMode);
    const scanDestination = useScanPrefs((s) => s.destination);
    const setScanDestination = useScanPrefs((s) => s.setDestination);

    const heightCm = parseDecimal(height);
    const kg = parseDecimal(weight);
    const fat = bodyFat.trim() ? parseDecimal(bodyFat) : null;
    const errors = {
        birthDate: !isValidDate(birthDate) || birthDate >= today ? t('profile.errorBirthDate') : null,
        height: heightCm == null || heightCm < 120 || heightCm > 230 ? t('profile.errorHeight') : null,
        weight: kg == null || kg < 30 || kg > 300 ? t('profile.errorWeight') : null,
        bodyFat: bodyFat.trim() && (fat == null || fat < 3 || fat > 60) ? t('profile.errorBodyFat') : null,
    };
    const complete = !!sex && !!activity && !Object.values(errors).some(Boolean);

    // The trend weight once there are weigh-ins, like Today; what was typed otherwise.
    const trendKg = weighIns.length ? trendWeights(weighIns).at(-1)!.kg : kg;
    // Measured maintenance once the logs and weigh-ins allow it, like Today.
    const preview = useDbQuery((d) =>
        complete && trendKg
            ? targetsWithData(d, { sex: sex!, birthDate, heightCm: heightCm!, activity: activity!, phase, ratePctPerWeek: rate, kg: trendKg, bodyFatPct: fat, today }).targets
            : null,
    );

    const edit = <T,>(setter: (v: T) => void) => (v: T) => {
        setter(v);
        setJustSaved(false);
    };

    const save = () => {
        setShowErrors(true);
        if (!complete) return;
        saveProfile(db, { sex, birthDate, heightCm, activity, phase, ratePctPerWeek: rate, bodyFatPct: fat, bodyFatMethod: fat ? method : null });
        if (typedWeight != null && kg !== lastKg) logWeighIn(db, today, kg!);
        setTypedWeight(null);
        setJustSaved(true);
    };

    const err = (e: string | null) => (showErrors ? e : null);

    return (
        <Screen>
            <AppText variant="title">{t('profile.title')}</AppText>
            <Card>
                <VersionStatus installed={INSTALLED_VERSION} status={versionStatus} />
            </Card>

            <AppText variant="heading">{t('profile.phase')}</AppText>
            <View style={{ gap: spacing.s }}>
                {PHASES.map((p) => {
                    const selected = p === phase;
                    return (
                        <Pressable
                            key={p}
                            accessibilityRole="radio"
                            accessibilityState={{ selected }}
                            onPress={() => {
                                edit(setPhase)(p);
                                setRate(PHASE_RATES[p].default);
                            }}
                            style={{
                                minHeight: TOUCH_TARGET + 16,
                                borderRadius: radius.l,
                                borderWidth: 1.5,
                                borderColor: selected ? colors.primary : colors.controlLine,
                                backgroundColor: selected ? colors.primaryFill : colors.surface,
                                padding: spacing.m,
                                justifyContent: 'center',
                            }}
                        >
                            <AppText variant="heading" style={{ color: selected ? colors.onFill : colors.text }}>
                                {t(`phase.${p}`)}
                            </AppText>
                            <AppText variant="caption" style={{ color: selected ? colors.onFill : colors.textSecondary }}>
                                {t(`phase.${p}.desc`)}
                            </AppText>
                        </Pressable>
                    );
                })}
            </View>

            {phase !== 'maintain' ? (
                <View style={{ gap: spacing.xs }}>
                    <AppText variant="label" secondary>
                        {t('profile.rate')}
                    </AppText>
                    <Chips options={PHASE_RATES[phase].options.map((r) => ({ value: r, label: t('profile.rateOption', { rate: signed(r) }) }))} value={rate} onChange={edit(setRate)} />
                    <AppText variant="caption" secondary>
                        {t(`profile.rateHint.${phase}`)}
                    </AppText>
                </View>
            ) : null}

            <AppText variant="heading">{t('profile.body')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('profile.sex')}
                </AppText>
                <Chips<Sex>
                    options={[
                        { value: 'female', label: t('sex.female') },
                        { value: 'male', label: t('sex.male') },
                    ]}
                    value={sex}
                    onChange={edit(setSex)}
                />
            </View>
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('profile.birthDate')} placeholder={t('profile.birthDatePlaceholder')} keyboardType="number-pad" maxLength={10} value={birthDate} onChangeText={(v) => edit(setBirthDate)(typeDate(v))} error={err(errors.birthDate)} />
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.m }}>
                <Field label={t('profile.height')} suffix="cm" numeric value={height} onChangeText={edit(setHeight)} placeholder="175" error={err(errors.height)} />
                <Field label={t('profile.weight')} suffix="kg" numeric value={weight} onChangeText={edit(setTypedWeight)} placeholder="75,0" error={err(errors.weight)} />
            </View>
            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('profile.activity')}
                </AppText>
                <Chips options={ACTIVITIES.map((a) => ({ value: a, label: t(`activity.${a}`) }))} value={activity} onChange={edit(setActivity)} />
                <AppText variant="caption" secondary>
                    {t('profile.activityHint')}
                </AppText>
            </View>
            <View style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('profile.bodyFat')} suffix="%" numeric value={bodyFat} onChangeText={edit(setBodyFat)} error={err(errors.bodyFat)} />
                    <View style={{ flex: 1 }} />
                </View>
                {bodyFat.trim() ? <Chips options={METHODS.map((m) => ({ value: m, label: t(`method.${m}`) }))} value={method} onChange={edit(setMethod)} /> : null}
                <AppText variant="caption" secondary>
                    {t('profile.bodyFatHint')}
                </AppText>
            </View>

            {preview ? (
                <Card style={{ gap: spacing.xs, backgroundColor: colors.onTargetSoft, borderWidth: 0 }}>
                    <AppText variant="label" style={{ color: colors.onTargetText }}>
                        {t('profile.targets')}
                    </AppText>
                    <AppText variant="title">{formatNumber(preview.kcal)} kcal</AppText>
                    <AppText variant="caption">{t('common.macros', { protein: preview.protein, carbs: preview.carbs, fat: preview.fat })}</AppText>
                    <AppText variant="caption">{t('profile.fiberTarget', { fiber: preview.fiber })}</AppText>
                    <AppText variant="caption" secondary>
                        {t('profile.maintenance', { kcal: formatNumber(preview.maintenance), low: formatNumber(preview.maintenanceLow), high: formatNumber(preview.maintenanceHigh) })}
                    </AppText>
                    <AppText variant="caption" secondary>
                        {t(preview.maintenanceSource === 'data' ? 'profile.estimateNoteData' : 'profile.estimateNote')}
                    </AppText>
                    {preview.rateOutsideBand ? (
                        <AppText variant="caption" style={{ color: colors.overText }}>
                            {t('profile.rateWarning')}
                        </AppText>
                    ) : null}
                    {preview.floored ? (
                        <AppText variant="caption" style={{ color: colors.overText }}>
                            {t('today.floored')}
                        </AppText>
                    ) : null}
                </Card>
            ) : null}

            <Button label={justSaved ? t('profile.saved') : t('profile.save')} onPress={save} />

            <Allergies />

            <TrainingSettings />

            <AppText variant="heading">{t('supplements.title')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <Button label={t('supplements.open')} kind="quiet" onPress={() => router.push('/suplementos')} />
                <AppText variant="caption" secondary>
                    {t('supplements.profileHint')}
                </AppText>
            </View>

            <AppText variant="heading">{t('profile.appearance')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <Chips options={THEME_MODES.map((m) => ({ value: m, label: t(`theme.${m}`) }))} value={themeMode} onChange={setThemeMode} />
                <AppText variant="caption" secondary>
                    {t('profile.appearanceHint')}
                </AppText>
            </View>
            <AppText variant="heading">{t('profile.scan')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <Chips options={SCAN_DESTINATIONS.map((d) => ({ value: d, label: t(`scanDestination.${d}`) }))} value={scanDestination} onChange={setScanDestination} />
                <AppText variant="caption" secondary>
                    {t('profile.scanHint')}
                </AppText>
            </View>
            <WeightSharingSettings />
            <Sharing />
            <BackupLink />
            <Updates />

            <AppText variant="caption" secondary>
                {t('profile.disclaimer')}
            </AppText>
            <AppText variant="caption" secondary>
                {t('profile.sources')}
            </AppText>
        </Screen>
    );
}

/** What the user said they are allergic to, and the button to change it. */
function Allergies() {
    const { declared, allergens } = useDbQuery(getUserAllergies);
    return (
        <>
            <AppText variant="heading">{t('allergies.title')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <AppText>{!declared ? t('allergies.undeclared') : allergens.length ? allergenNames(allergens.map((a) => a.allergen)) : t('allergies.noneDeclared')}</AppText>
                <Button label={t(declared ? 'allergies.change' : 'allergies.declare')} kind="quiet" onPress={() => router.push('/alergias')} />
            </View>
        </>
    );
}

/** Opens the backup screen, and says when the last copy was made. */
function BackupLink() {
    const at = useLastBackup((s) => s.at);
    return (
        <>
            <AppText variant="heading">{t('backup.title')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <Button label={t('backup.open')} kind="quiet" onPress={() => router.push('/copia')} />
                <AppText variant="caption" secondary>
                    {at ? t('backup.last', { date: dateTimeLabel(at) }) : t('backup.never')}
                </AppText>
            </View>
        </>
    );
}

/** Whether EarnBurn, on this phone, can read the daily totals. */
function Sharing() {
    const enabled = useSharing((s) => s.enabled);
    if (!canShare()) return null;
    return (
        <>
            <AppText variant="heading">{t('sharing.title')}</AppText>
            <View style={{ gap: spacing.xs }}>
                <Chips<'on' | 'off'>
                    options={[
                        { value: 'on', label: t('sharing.on') },
                        { value: 'off', label: t('sharing.off') },
                    ]}
                    value={enabled ? 'on' : 'off'}
                    onChange={(v) => void setSharing(db, v === 'on')}
                />
                <AppText variant="caption" secondary>
                    {t('sharing.hint')}
                </AppText>
            </View>
        </>
    );
}

/** The installed version, a button to look for a newer one and the daily check on or off. */
function Updates() {
    const { colors } = useTheme();
    const update = useAvailableUpdate();
    const versionStatus = useVersionStatus();
    const status = useUpdates((s) => s.status);
    const autoCheck = useUpdates((s) => s.autoCheck);
    const setAutoCheck = useUpdates((s) => s.setAutoCheck);
    const check = useUpdates((s) => s.check);
    const checking = status === 'checking';
    return (
        <>
            <AppText variant="heading">{t('profile.updates')}</AppText>
            <View style={{ gap: spacing.s }}>
                <VersionStatus installed={INSTALLED_VERSION} status={versionStatus} />
                {update ? <UpdateCard release={update} style={{ marginVertical: spacing.s }} /> : null}
                <Button label={t(checking ? 'update.checking' : 'update.check')} kind={update ? 'quiet' : 'main'} disabled={checking} onPress={() => void check()} />
                {status === 'offline' || status === 'busy' ? (
                    <AppText variant="caption" style={{ color: colors.overText }}>
                        {t(status === 'busy' ? 'update.busy' : 'update.offline')}
                    </AppText>
                ) : null}
                <AppText variant="label" secondary>
                    {t('update.auto')}
                </AppText>
                <Chips<'on' | 'off'>
                    options={[
                        { value: 'on', label: t('update.autoOn') },
                        { value: 'off', label: t('update.autoOff') },
                    ]}
                    value={autoCheck ? 'on' : 'off'}
                    onChange={(v) => setAutoCheck(v === 'on')}
                />
                <AppText variant="caption" secondary>
                    {t('update.autoHint')}
                </AppText>
            </View>
        </>
    );
}
