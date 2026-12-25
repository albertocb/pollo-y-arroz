import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { db } from '../db/client';
import { useDbQuery } from '../db/useDbQuery';
import { t } from '../i18n';
import { checkFoods } from '../repositories/allergens';
import { deleteIntake, drinkWater, intakeDay, takeItem, type IntakeItem } from '../repositories/intakes';
import { showDialog } from '../store/dialog';
import { confirmAllergens } from './confirmAllergens';
import { IntakeCard } from './IntakeCard';

const UNDO_MS = 6000;

/** The card on Today with its data: logs on a tap and offers to undo it for a moment. */
export function IntakeToday({ today }: { today: string }) {
    const day = useDbQuery((d) => intakeDay(d, today));
    const [last, setLast] = useState<{ id: number; name: string } | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    const logged = (id: number, name: string) => {
        clearTimeout(timer.current);
        setLast({ id, name });
        timer.current = setTimeout(() => setLast(null), UNDO_MS);
    };
    const take = (item: IntakeItem) =>
        confirmAllergens(item.foodId != null ? checkFoods(db, [item.foodId]) : [], item.name, () => logged(takeItem(db, item.id, { date: today }), item.name));

    return (
        <IntakeCard
            day={day}
            undo={
                last && {
                    name: last.name,
                    onUndo: () => {
                        clearTimeout(timer.current);
                        deleteIntake(db, last.id);
                        setLast(null);
                    },
                }
            }
            onWater={(ml) => logged(drinkWater(db, t('intake.water'), ml, { date: today }), `${t('intake.water')} ${ml} ml`)}
            onOtherWater={() => router.push({ pathname: '/toma', params: { date: today } })}
            onTake={(item, done) => {
                if (!done) return take(item);
                showDialog(t('intake.againTitle', { name: item.name }), t('intake.againBody'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('intake.again'), onPress: () => take(item) },
                ]);
            }}
            onAdjust={(item) => router.push({ pathname: '/toma', params: { date: today, itemId: item.id } })}
            onSeeAll={() => router.push('/tomas')}
            onSetUp={() => router.push('/suplementos')}
        />
    );
}
