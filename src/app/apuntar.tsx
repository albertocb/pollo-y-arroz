import { useLocalSearchParams } from 'expo-router';
import { AddFood } from '../components/AddFood';
import { isValidDate, localDate } from '../domain/common/dates';

/** Adding something else to a meal of an earlier day. */
export default function AddToPastDay() {
    const params = useLocalSearchParams<{ date?: string; meal?: string }>();
    const date = params.date && isValidDate(params.date) ? params.date : localDate();
    return <AddFood past={{ date, meal: params.meal ?? 'breakfast' }} />;
}
