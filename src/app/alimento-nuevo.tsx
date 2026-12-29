import { router, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { AllergenNotice } from '../components/AllergenNotice';
import { UnitField } from '../components/AmountField';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chips } from '../components/Chips';
import { confirmAllergens } from '../components/confirmAllergens';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { check, type Allergen } from '../domain/allergens/allergens';
import { allergensInName } from '../domain/allergens/names';
import { formatNumber, parseDecimal } from '../domain/common/numbers';
import { estimateDensity, litresText, MAX_MACROS_PER_100_ML, packMl, per100gFromMl, type PackUnit } from '../domain/nutrition/liquid';
import { pickFood } from '../domain/nutrition/pickedFood';
import { deviceLanguage, t } from '../i18n';
import { getUserAllergies, productFacts, saveProductAllergens } from '../repositories/allergens';
import { createFood, getFood } from '../repositories/foods';
import { acceptPurchase } from '../repositories/purchases';
import { addToShopping } from '../repositories/shopping';
import { COFID_ATTRIBUTION, sharedAllergens, suggestFoods, type Suggestion } from '../sources/cofid';
import { SOURCE_NAMES, type FoodState, type GenericSource } from '../sources/genericFoods';
import { canContribute, type LabelPer, type LabelValues, type PackContents } from '../sources/offContribute';
import { isComplete, lookupBarcode, OFF_SOURCE, scanNotice, type Lookup } from '../sources/openFoodFacts';
import { addToDraft, type FoodTarget } from '../store/batchDraft';
import { useContribution } from '../store/contribution';
import { usePurchaseLink } from '../store/purchaseLink';
import { useScanPrefs } from '../store/scanPrefs';
import { useSupplementFood } from '../store/supplementFood';
import { spacing, useTheme } from '../theme/theme';

type Values = { kcal: string; protein: string; carbs: string; fat: string; fiber: string };
/** Where the values on screen come from, until the user changes one: then they are the user's. */
type ValuesFrom = 'off' | GenericSource | null;
const EMPTY: Values = { kcal: '', protein: '', carbs: '', fat: '', fiber: '' };
const show = (n: number | null) => (n == null ? '' : formatNumber(n, n % 1 ? 1 : 0).replace('.', ''));

/**
 * A food per 100 g or 100 ml, typed from its label or filled from Open Food Facts when
 * it comes from a scanned barcode. When Open Food Facts lacks the product or
 * its values, the closest foods of CoFID (the UK table) are offered by name. `for` says where it goes next: logging it,
 * the batch or recipe being written, a quick batch, or the screen that asks what it is for.
 */
export default function NewFood() {
    const params = useLocalSearchParams<{ name?: string; for?: FoodTarget; barcode?: string; date?: string; meal?: string }>();
    const target: FoodTarget = params.for ?? 'log';
    const barcode = params.barcode ?? null;
    const { colors } = useTheme();
    const [name, setName] = useState(params.name ?? '');
    const [brand, setBrand] = useState('');
    // Ingredients come raw as sold; only what is eaten as it is starts as "ready".
    const eatsIt = target === 'log' || target === 'supplement' || (target === 'link' && usePurchaseLink.getState().use === 'eat') || (target === 'choose' && useScanPrefs.getState().destination === 'eat');
    const [state, setState] = useState<FoodState>(eatsIt ? 'ready' : 'raw');
    const [values, setValues] = useState<Values>(EMPTY);
    const [lookup, setLookup] = useState<Lookup | 'loading' | null>(barcode ? 'loading' : null);
    const [pack, setPack] = useState('');
    const [packUnit, setPackUnit] = useState<PackUnit>('g');
    const [per, setPer] = useState<LabelPer>('100g');
    // Until the user says what the values are for, they go with how the pack is sold.
    const [perChosen, setPerChosen] = useState(false);
    const [valuesFrom, setValuesFrom] = useState<ValuesFrom>(null);
    const [picked, setPicked] = useState<string | null>(null);
    // Stays if the user then corrects the values: only going through the label takes a warning off.
    const [similar, setSimilar] = useState<readonly Allergen[]>([]);
    const [error, setError] = useState<string | null>(null);
    // What the user copied from the label: the only values that may be sent to Open Food Facts.
    const [typed, setTyped] = useState<(keyof Values)[]>([]);
    const sentToOff = useContribution((s) => barcode != null && s.sent.includes(barcode));

    useEffect(() => {
        if (!barcode) return;
        let live = true;
        lookupBarcode(barcode).then((result) => {
            if (!live) return;
            setLookup(result);
            if (result.kind !== 'found') return;
            const p = result.product;
            setName(p.name);
            setBrand(p.brand ?? '');
            if (p.packMl) setPack(litresText(p.packMl));
            else if (p.packGrams) setPack(show(p.packGrams));
            setPackUnit(p.packMl ? 'L' : 'g');
            setPer(p.per);
            setValues({ kcal: show(p.kcal), protein: show(p.protein), carbs: show(p.carbs), fat: show(p.fat), fiber: show(p.fiber) });
            setValuesFrom('off');
            setTyped([]);
        });
        return () => {
            live = false;
        };
    }, [barcode]);

    const set = (key: keyof Values) => (text: string) => {
        setValuesFrom(null);
        setValues((v) => ({ ...v, [key]: text }));
        setTyped((keys) => (keys.includes(key) ? keys : [...keys, key]));
    };
    const fromOff = lookup !== 'loading' && lookup?.kind === 'found';
    const offComplete = fromOff && isComplete(lookup.product);
    const typedValues = valuesFrom === null && Object.values(values).some((v) => v.trim());
    // Offer generic foods (CoFID first) while the values are missing or incomplete, until the user picks one or types their own.
    const offerGeneric = lookup !== 'loading' && !offComplete && !picked && !typedValues;
    // Deferred, so typing the name never waits for the search.
    const searched = useDeferredValue(name);
    const suggestions = useMemo(() => (offerGeneric && searched.trim().length >= 3 ? suggestFoods(searched, deviceLanguage()) : []), [offerGeneric, searched]);

    const pickGeneric = (f: Suggestion) => {
        if (!name.trim()) setName(f.name);
        setState(f.state);
        setValues({ kcal: show(f.kcal), protein: show(f.protein), carbs: show(f.carbs), fat: show(f.fat), fiber: show(f.fiber) });
        setValuesFrom(f.source);
        // The tables are per 100 g, also for drinks.
        setPer('100g');
        setPerChosen(true);
        setPicked(f.name);
        setSimilar(f.allergens);
        setTyped([]);
    };

    const choosePackUnit = (unit: PackUnit) => {
        setPackUnit(unit);
        if (!perChosen) setPer(unit === 'L' ? '100ml' : '100g');
    };
    const choosePer = (value: LabelPer) => {
        setPer(value);
        setPerChosen(true);
    };
    const perMl = per === '100ml';
    const typedPack = pack.trim() ? parseDecimal(pack) : null;
    const volume = packUnit === 'L' ? packMl(typedPack) : null;
    // Measured by volume: sold in litres or labelled per 100 ml.
    const density = packUnit === 'L' || perMl ? estimateDensity(name, { protein: parseDecimal(values.protein) ?? 0, carbs: parseDecimal(values.carbs) ?? 0, fat: parseDecimal(values.fat) ?? 0 }, perMl) : null;
    const packInvalid = !!pack.trim() && !(packUnit === 'L' ? volume : typedPack && typedPack > 0);
    const packError = t(packUnit === 'L' ? 'food.errorPackLitres' : 'food.errorPack');

    const current = fromOff ? lookup.product : null;
    // Not saved yet, so checked from Open Food Facts' answer and the similar food picked; the label can be gone through once it is.
    const mine = useDbQuery(getUserAllergies).allergens;
    const findings = lookup === 'loading' ? [] : check([{ id: 0, name, generic: null, facts: productFacts(current?.allergens ?? null, similar), hints: [...allergensInName(name), ...sharedAllergens(suggestions)] }], mine);
    // A food typed by hand says something only when there is something to say.
    const showNotice = barcode != null || findings.some((f) => f.status !== 'unconfirmed' || f.likely);
    const canAdd = barcode != null && lookup !== 'loading' && lookup != null && lookup.kind !== 'offline' && !offComplete && canContribute(barcode, current);

    const addToOff = () => {
        const label: LabelValues = { kcal: null, protein: null, carbs: null, fat: null, fiber: null };
        for (const key of typed) {
            if (!values[key].trim()) continue;
            const n = parseDecimal(values[key]);
            if (n == null) return setError(t('off.errorValues'));
            label[key] = n;
        }
        // No food has more than 900 kcal (pure fat) or 100 g of macros in 100 g: a typo must not become public.
        if ((label.kcal ?? 0) > 900 || (label.fiber ?? 0) > 100 || (label.protein ?? 0) + (label.carbs ?? 0) + (label.fat ?? 0) > 100) return setError(t('off.errorValues'));
        if (packInvalid) return setError(packError);
        setError(null);
        const contents: PackContents | null = volume ? { amount: volume, unit: 'ml' } : typedPack ? { amount: typedPack, unit: 'g' } : null;
        useContribution.getState().start({ barcode: barcode!, current, name, brand, pack: contents, per, values: label });
        router.push('/aportar');
    };

    const save = () => {
        const kcal = parseDecimal(values.kcal);
        const protein = parseDecimal(values.protein);
        const carbs = parseDecimal(values.carbs);
        const fat = parseDecimal(values.fat);
        // Empty fibre is "no data", not 0: the day's fibre then shows as a lower bound.
        const fiberText = values.fiber.trim();
        const fiber = fiberText ? parseDecimal(fiberText) : null;
        if (!name.trim() || kcal == null || protein == null || carbs == null || fat == null) return setError(t('food.errorRequired'));
        if (fiberText && fiber == null) return setError(t('food.errorFiber'));
        if (protein + carbs + fat > (perMl ? MAX_MACROS_PER_100_ML : 100)) return setError(t(perMl ? 'food.errorMacrosMl' : 'food.errorMacros'));
        if (packInvalid) return setError(packError);
        const packGrams = volume && density ? volume * density : typedPack;
        const per100g = (n: number) => (perMl && density ? per100gFromMl(n, density) : n);
        // Values the user corrected are theirs, not Open Food Facts' or CoFID's.
        const source = valuesFrom === 'off' ? OFF_SOURCE : valuesFrom ? SOURCE_NAMES[valuesFrom] : undefined;
        const store = () => {
            const id = createFood(db, {
                name,
                brand,
                state,
                kcal: per100g(kcal),
                protein: per100g(protein),
                carbs: per100g(carbs),
                fat: per100g(fat),
                fiber: fiber == null ? null : per100g(fiber),
                barcode,
                source,
                packGrams,
                density,
            });
            saveProductAllergens(db, id, current?.allergens ?? null, similar);
            if (target === 'log') return router.replace({ pathname: '/registrar', params: { foodId: id, ...(params.date ? { date: params.date, meal: params.meal } : {}) } });
            // The pack weight is saved with the food: a quick batch starts from it, now and next time.
            if (target === 'choose') return router.replace({ pathname: '/escaneado', params: { foodId: id } });
            if (target === 'quick') return router.replace({ pathname: '/lote-rapido', params: { foodId: id } });
            // Scanning the whole shop: onto the list and back to the camera for the next pack.
            if (target === 'shopping') {
                addToShopping(db, id);
                return router.back();
            }
            if (target === 'link') {
                const { item, use } = usePurchaseLink.getState();
                if (item) acceptPurchase(db, item, id, use);
                return router.back();
            }
            if (target === 'supplement') {
                useSupplementFood.getState().pick(id);
                return router.back();
            }
            const food = getFood(db, id)!;
            addToDraft(target, pickFood(food));
            router.back();
        };
        // The other destinations are screens that ask before anything is added.
        if (target === 'batch' || target === 'recipe' || target === 'shopping' || target === 'link') confirmAllergens(findings, name.trim(), store);
        else store();
    };

    let notice: string | null = null;
    if (lookup && lookup !== 'loading') {
        if (lookup.kind === 'found') notice = scanNotice(lookup.product, t);
        else if (lookup.kind === 'not_found') notice = t('scan.notFound');
        else notice = t('scan.offline');
    }

    return (
        <Screen pushed footer={<Button label={t('food.save')} disabled={lookup === 'loading'} onPress={save} />}>
            <Header title={barcode ? t('scan.productTitle') : t('food.newTitle')} />
            {barcode ? (
                <Card style={{ gap: spacing.xs, backgroundColor: fromOff ? colors.onTargetSoft : colors.accentSoft, borderWidth: 0 }}>
                    <AppText variant="label" secondary>
                        {t('scan.code', { code: barcode })}
                    </AppText>
                    {lookup === 'loading' ? (
                        <View style={{ flexDirection: 'row', gap: spacing.s, alignItems: 'center' }}>
                            <ActivityIndicator color={colors.primary} />
                            <AppText>{t('scan.looking')}</AppText>
                        </View>
                    ) : (
                        <AppText>{notice}</AppText>
                    )}
                    {canAdd && !sentToOff ? (
                        <AppText variant="caption" secondary>
                            {t('off.hint')}
                        </AppText>
                    ) : null}
                </Card>
            ) : null}
            <View style={{ flexDirection: 'row' }}>
                <Field label={t('food.name')} value={name} onChangeText={setName} autoFocus={!name && !barcode} />
            </View>
            {barcode ? (
                <>
                    <View style={{ flexDirection: 'row' }}>
                        <Field label={t('food.brand')} value={brand} onChangeText={setBrand} />
                    </View>
                    <View style={{ gap: spacing.xs }}>
                        <View style={{ flexDirection: 'row' }}>
                            <UnitField<PackUnit> label={t('food.pack')} units={['g', 'L']} unit={packUnit} onUnit={choosePackUnit} value={pack} onChangeText={setPack} placeholder={packUnit === 'L' ? '1,136' : t('food.packPlaceholder')} />
                        </View>
                        {packUnit === 'L' && pack.trim() ? (
                            <AppText variant="caption" secondary={!packInvalid} style={packInvalid ? { color: colors.overText } : undefined}>
                                {volume && density ? t('food.packVolume', { ml: formatNumber(volume), grams: formatNumber(volume * density) }) : packError}
                            </AppText>
                        ) : null}
                    </View>
                </>
            ) : null}
            {showNotice ? <AllergenNotice findings={findings} /> : null}
            {suggestions.length ? (
                <Card style={{ gap: spacing.s }}>
                    <View>
                        <AppText variant="heading">{t('cofid.title')}</AppText>
                        <AppText variant="caption" secondary>
                            {t('cofid.hint')}
                        </AppText>
                    </View>
                    {suggestions.map((f) => (
                        <Pressable
                            key={f.id}
                            onPress={() => pickGeneric(f)}
                            accessibilityRole="button"
                            style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingVertical: spacing.xs, opacity: pressed ? 0.6 : 1 })}
                        >
                            <AppText>{f.name}</AppText>
                            <AppText variant="caption" secondary>
                                {t('cofid.values', { kcal: show(f.kcal), protein: show(f.protein), carbs: show(f.carbs), fat: show(f.fat) })}
                            </AppText>
                        </Pressable>
                    ))}
                </Card>
            ) : null}
            {picked && valuesFrom && valuesFrom !== 'off' ? (
                <AppText variant="caption" secondary>
                    {t('cofid.picked', { name: picked, source: SOURCE_NAMES[valuesFrom] })}
                </AppText>
            ) : null}
            <View style={{ gap: spacing.xs }}>
                <AppText variant="label" secondary>
                    {t('food.state')}
                </AppText>
                <Chips<FoodState>
                    options={(['raw', 'cooked', 'ready'] as const).map((s) => ({ value: s, label: t(`state.${s}`) }))}
                    value={state}
                    onChange={setState}
                />
                {barcode ? (
                    <AppText variant="caption" secondary>
                        {t('scan.stateHint')}
                    </AppText>
                ) : null}
            </View>
            <Card style={{ gap: spacing.m }}>
                <View>
                    <AppText variant="heading">{t('food.values')}</AppText>
                    <AppText variant="caption" secondary>
                        {valuesFrom ? t('scan.checkLabel') : t('food.labelHint')}
                    </AppText>
                </View>
                <Chips<LabelPer>
                    options={[
                        { value: '100g', label: t('food.per100') },
                        { value: '100ml', label: t('food.per100ml') },
                    ]}
                    value={per}
                    onChange={choosePer}
                />
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('food.kcal')} suffix="kcal" numeric value={values.kcal} onChangeText={set('kcal')} />
                    <Field label={t('food.protein')} suffix="g" numeric value={values.protein} onChangeText={set('protein')} />
                </View>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('food.carbs')} suffix="g" numeric value={values.carbs} onChangeText={set('carbs')} />
                    <Field label={t('food.fat')} suffix="g" numeric value={values.fat} onChangeText={set('fat')} />
                </View>
                <View style={{ flexDirection: 'row', gap: spacing.m }}>
                    <Field label={t('food.fiber')} suffix="g" numeric value={values.fiber} onChangeText={set('fiber')} placeholder={t('food.fiberNoData')} />
                    <View style={{ flex: 1 }} />
                </View>
                <AppText variant="caption" secondary>
                    {t('food.fiberHint')}
                </AppText>
                {valuesFrom === 'off' ? (
                    <AppText variant="caption" secondary>
                        {t('scan.attribution')}
                    </AppText>
                ) : null}
                {valuesFrom === 'cofid' ? (
                    <AppText variant="caption" secondary>
                        {COFID_ATTRIBUTION}
                    </AppText>
                ) : null}
            </Card>
            {canAdd ? (
                sentToOff ? (
                    <AppText variant="caption" secondary>
                        {t('off.alreadySent')}
                    </AppText>
                ) : (
                    <View style={{ gap: spacing.xs }}>
                        <Button label={t('off.add')} kind="quiet" onPress={addToOff} />
                        <AppText variant="caption" secondary>
                            {t(picked ? 'off.addHintGeneric' : 'off.addHint')}
                        </AppText>
                    </View>
                )
            ) : null}
            {error ? <AppText style={{ color: colors.overText }}>{error}</AppText> : null}
        </Screen>
    );
}
