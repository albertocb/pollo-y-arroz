import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Header } from '../components/Header';
import { Divider } from '../components/ListRow';
import { Screen } from '../components/Screen';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { formatNumber, parseDecimal } from '../domain/common/numbers';
import { DAY_KINDS, parseTime, REMINDER_DELAY_MINUTES, type DayKind } from '../domain/patterns/patterns';
import { amountText, defaultUnit, toGrams } from '../domain/nutrition/liquid';
import { t } from '../i18n';
import { remindersEnabled, setRemindersEnabled } from '../notifications/reminders';
import { deletePatternItem, getPattern, saveSlot, setPatternItemGrams, type PatternItem, type PatternSlot } from '../repositories/patterns';
import { showDialog } from '../store/dialog';
import { spacing, TOUCH_TARGET, useTheme } from '../theme/theme';

/**
 * The two fixed patterns, Monday to Friday and the weekend: the time and name
 * of each meal and its usual amounts. Foods come from a day saved from Today.
 */
export default function Patterns() {
    const [kind, setKind] = useState<DayKind>('weekday');
    const [reminders, setReminders] = useState(remindersEnabled);
    const [denied, setDenied] = useState(false);
    const slots = useDbQuery((d) => getPattern(d, kind));

    const toggleReminders = async (on: boolean) => {
        const result = await setRemindersEnabled(db, on);
        setReminders(result);
        setDenied(on && !result);
    };

    return (
        <Screen pushed>
            <Header title={t('pattern.title')} />
            <AppText secondary>{t('pattern.intro')}</AppText>

            <Card style={{ gap: spacing.s }}>
                <AppText variant="heading">{t('pattern.reminders')}</AppText>
                <AppText variant="caption" secondary>
                    {t('pattern.remindersHint', { minutes: REMINDER_DELAY_MINUTES })}
                </AppText>
                <Chips
                    options={[
                        { value: 1, label: t('pattern.remindersOn') },
                        { value: 0, label: t('pattern.remindersOff') },
                    ]}
                    value={reminders ? 1 : 0}
                    onChange={(v) => toggleReminders(v === 1)}
                />
                {denied ? <AppText variant="caption">{t('pattern.remindersDenied')}</AppText> : null}
            </Card>

            <Chips options={DAY_KINDS.map((k) => ({ value: k, label: t(`pattern.kind.${k}`) }))} value={kind} onChange={setKind} />
            {slots.map((slot) => (
                <SlotCard key={`${kind}-${slot.meal}`} kind={kind} slot={slot} />
            ))}
        </Screen>
    );
}

function SlotCard({ kind, slot }: { kind: DayKind; slot: PatternSlot }) {
    const [time, setTime] = useState(slot.time);
    const [label, setLabel] = useState(slot.label ?? '');
    const [timeError, setTimeError] = useState<string | null>(null);

    const save = (change: Partial<PatternSlot>) => {
        const next = { meal: slot.meal, time: slot.time, label: slot.label, enabled: slot.enabled, ...change };
        saveSlot(db, kind, next);
    };
    const saveTime = () => {
        const parsed = parseTime(time);
        if (!parsed) return setTimeError(t('pattern.errorTime'));
        setTimeError(null);
        setTime(parsed);
        save({ time: parsed });
    };

    return (
        <Card style={{ gap: spacing.m }}>
            <AppText variant="heading">{t(`meal.${slot.meal}`)}</AppText>
            <View style={{ flexDirection: 'row', gap: spacing.s, alignItems: 'flex-start' }}>
                <View style={{ width: 96 }}>
                    <Field label={t('pattern.time')} keyboardType="numbers-and-punctuation" value={time} onChangeText={setTime} onEndEditing={saveTime} error={timeError} placeholder="16:30" />
                </View>
                <Field label={t('pattern.label')} value={label} onChangeText={setLabel} onEndEditing={() => save({ label })} placeholder={t(`meal.${slot.meal}`)} />
            </View>
            <Chips
                options={[
                    { value: 1, label: t('pattern.enabled') },
                    { value: 0, label: t('pattern.off') },
                ]}
                value={slot.enabled ? 1 : 0}
                onChange={(v) => save({ enabled: v === 1 })}
            />
            {slot.items.length === 0 ? (
                <AppText variant="caption" secondary>
                    {t('pattern.emptySlot')}
                </AppText>
            ) : (
                <View>
                    {slot.items.map((item, i) => (
                        <View key={item.id}>
                            {i > 0 ? <Divider /> : null}
                            <ItemRow item={item} />
                        </View>
                    ))}
                </View>
            )}
        </Card>
    );
}

function ItemRow({ item }: { item: PatternItem }) {
    const { colors } = useTheme();
    const unit = defaultUnit(item.density);
    const saved = item.density ? amountText(item.grams, unit, item.density) : formatNumber(item.grams, item.grams % 1 ? 1 : 0).replace('.', '');
    const [grams, setGrams] = useState(saved);
    const saveGrams = () => {
        // Left as it was: nothing to save, and no rounding of what is kept.
        if (grams === saved) return;
        const g = parseDecimal(grams);
        if (g && g > 0) setPatternItemGrams(db, item.id, toGrams(g, unit, item.density));
        else setGrams(saved);
    };
    const remove = () =>
        showDialog(t('pattern.deleteItem', { name: item.name }), undefined, [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('common.delete'), style: 'destructive', onPress: () => deletePatternItem(db, item.id) },
        ]);
    return (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s, paddingVertical: spacing.s }}>
            <Field label={item.name} suffix={unit} numeric value={grams} onChangeText={setGrams} onEndEditing={saveGrams} />
            <Pressable accessibilityRole="button" accessibilityLabel={`${t('common.delete')} ${item.name}`} onPress={remove} style={{ width: TOUCH_TARGET, height: TOUCH_TARGET + 4, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
        </View>
    );
}
