import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AllergenNotice } from '../components/AllergenNotice';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { confirmAllergens } from '../components/confirmAllergens';
import { dayName } from '../components/dayName';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { amountsLabel } from '../components/intakeLabels';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { isValidDate, localDate, localTime } from '../domain/common/dates';
import { parseDecimal } from '../domain/common/numbers';
import { NO_AMOUNTS, scaleAmounts } from '../domain/intake/intake';
import { parseTime } from '../domain/patterns/patterns';
import { t } from '../i18n';
import { checkFoods } from '../repositories/allergens';
import { deleteIntake, drinkWater, getIntake, getIntakeItem, takeItem, updateIntake } from '../repositories/intakes';
import { showDialog } from '../store/dialog';
import { spacing } from '../theme/theme';

const typed = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

/** One intake, new (an item, or water without `itemId`) or already logged: how much and when. */
export default function IntakeScreen() {
    const params = useLocalSearchParams<{ date?: string; itemId?: string; intakeId?: string }>();
    // Read once: the screen is a form over what was there when it opened.
    const [saved] = useState(() => (params.intakeId ? getIntake(db, Number(params.intakeId)) : undefined));
    const [item] = useState(() => (params.itemId ? getIntakeItem(db, Number(params.itemId)) : undefined));
    const date = saved?.date ?? (params.date && isValidDate(params.date) ? params.date : localDate());
    // Plain water is written in ml; anything else, in doses.
    const inMl = saved ? saved.itemId == null && saved.waterMl != null : !item;
    const before = saved ? (inMl ? saved.waterMl! : saved.doses) : null;
    const [amount, setAmount] = useState(before != null ? typed(before) : inMl ? '' : '1');
    const [time, setTime] = useState(saved ? (saved.time ?? '') : date === localDate() ? localTime() : '');

    const name = saved?.name ?? item?.name ?? t('intake.water');
    const value = parseDecimal(amount);
    const parsedTime = time.trim() ? parseTime(time) : null;
    const timeError = !!time.trim() && parsedTime == null;
    const valid = value != null && value > 0 && !timeError;
    const perUnit = saved ? scaleAmounts(saved, 1 / before!) : item ? item : { ...NO_AMOUNTS, waterMl: 1 };

    // Plain water has nothing to check.
    const findings = useDbQuery((d) => (item ? checkFoods(d, item.foodId != null ? [item.foodId] : []) : []));

    const save = () => {
        if (!valid) return;
        confirmAllergens(findings, name, store);
    };
    const store = () => {
        if (!valid) return;
        if (saved) updateIntake(db, saved.id, { time: parsedTime, times: value / before! });
        else if (item) takeItem(db, item.id, { date, time: parsedTime }, value);
        else drinkWater(db, name, value, { date, time: parsedTime });
        router.back();
    };
    const remove = (intakeId: number) =>
        showDialog(t('today.deleteTitle', { name }), saved?.logEntryId != null ? t('intakeEdit.deleteFood') : undefined, [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('common.delete'),
                style: 'destructive',
                onPress: () => {
                    deleteIntake(db, intakeId);
                    router.back();
                },
            },
        ]);

    return (
        <Screen pushed footer={<Button label={t(saved ? 'intakeEdit.save' : 'log.save')} disabled={!valid} onPress={save} />}>
            <Header title={`${name} · ${dayName(date)}`} />
            <View style={{ flexDirection: 'row', gap: spacing.m }}>
                <Field label={t(inMl ? 'log.grams' : 'intakeEdit.doses')} suffix={inMl ? 'ml' : undefined} numeric autoFocus={!saved} selectTextOnFocus value={amount} onChangeText={setAmount} placeholder={inMl ? '330' : '1'} />
                <Field label={t('intakeEdit.time')} numeric value={time} onChangeText={setTime} placeholder="18:30" error={timeError ? t('intakeEdit.errorTime') : null} />
            </View>
            {valid && !inMl ? <AppText secondary>{amountsLabel(scaleAmounts(perUnit, value))}</AppText> : null}
            {(saved ? saved.logEntryId != null : item?.foodId != null) ? (
                <AppText variant="caption" secondary>
                    {t('intakeEdit.foodHint')}
                </AppText>
            ) : null}
            <AllergenNotice findings={findings} foodId={item?.foodId} />
            {saved ? <Button label={t('common.delete')} kind="danger" onPress={() => remove(saved.id)} /> : null}
        </Screen>
    );
}
