import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { dayName } from '../components/dayName';
import { Header } from '../components/Header';
import { amountsLabel } from '../components/intakeLabels';
import { Divider, ListRow } from '../components/ListRow';
import { Screen } from '../components/Screen';
import { useDbQuery } from '../db/useDbQuery';
import { addDays } from '../domain/common/dates';
import { formatNumber } from '../domain/common/numbers';
import { sumAmounts } from '../domain/intake/intake';
import { useToday } from '../hooks/useToday';
import { t } from '../i18n';
import { intakesForDate, listIntakeItems } from '../repositories/intakes';
import { entriesForDate } from '../repositories/log';
import { TOUCH_TARGET, useTheme } from '../theme/theme';

/** Everything taken on a day, to correct it, and to add what was forgotten on earlier days. */
export default function Intakes() {
    const { colors } = useTheme();
    const today = useToday();
    const [date, setDate] = useState(today);
    // Left open on today, it follows the day.
    const [day, setDay] = useState(today);
    if (day !== today) {
        setDay(today);
        if (date === day) setDate(today);
    }
    const taken = useDbQuery((d) => intakesForDate(d, date));
    const items = useDbQuery(listIntakeItems);
    const entries = useDbQuery((d) => entriesForDate(d, date));
    // A shake has no amounts of its own: what it gave is in the diary.
    const foodLabel = (entryId: number | null) => {
        const e = entries.find((x) => x.id === entryId);
        return e ? t('intake.amount.food', { g: formatNumber(e.grams), protein: formatNumber(e.protein) }) : null;
    };
    const total = amountsLabel(sumAmounts(taken));
    const arrow = (icon: 'chevron-back' | 'chevron-forward', days: number, label: string, disabled = false) => (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => setDate(addDays(date, days))}
            style={{ width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}
        >
            <Ionicons name={icon} size={22} color={colors.text} />
        </Pressable>
    );

    return (
        <Screen pushed>
            <Header title={t('intakes.title')} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                {arrow('chevron-back', -1, t('intakes.previous'))}
                <AppText variant="heading">{dayName(date)}</AppText>
                {arrow('chevron-forward', 1, t('intakes.next'), date >= today)}
            </View>

            {taken.length === 0 ? (
                <AppText secondary>{t('intakes.empty')}</AppText>
            ) : (
                <>
                    <Card style={{ paddingVertical: 4 }}>
                        {taken.map((i, n) => (
                            <View key={i.id}>
                                {n > 0 ? <Divider /> : null}
                                <ListRow title={i.name} detail={[i.time, foodLabel(i.logEntryId), amountsLabel(i)].filter(Boolean).join(' · ')} onPress={() => router.push({ pathname: '/toma', params: { intakeId: i.id } })} />
                            </View>
                        ))}
                    </Card>
                    {total ? (
                        <AppText variant="caption" secondary>
                            {t('intakes.total', { total })}
                        </AppText>
                    ) : null}
                </>
            )}

            <AppText variant="heading">{t('intakes.add')}</AppText>
            <Card style={{ paddingVertical: 4 }}>
                <ListRow title={t('intake.water')} onPress={() => router.push({ pathname: '/toma', params: { date } })} />
                {items.map((item) => (
                    <View key={item.id}>
                        <Divider />
                        <ListRow title={item.name} detail={amountsLabel(item)} onPress={() => router.push({ pathname: '/toma', params: { date, itemId: item.id } })} />
                    </View>
                ))}
            </Card>
            <Button label={t('supplements.title')} kind="quiet" onPress={() => router.push('/suplementos')} />
        </Screen>
    );
}
