import { fireEvent, render, screen } from '@testing-library/react-native';
import { DayTypeCard } from '../src/components/DayTypeCard';
import { TrainingSettings } from '../src/components/TrainingSettings';
import { addDays, localDate } from '../src/domain/common/dates';
import { splitWeek } from '../src/domain/targets/trainingSplit';
import { getTrainingPlan, setDayTraining, setTrainingSplit, setTrainingWeekdays } from '../src/repositories/training';

jest.mock('../src/db/client', () => ({ db: {} }));
jest.mock('../src/db/useDbQuery', () => ({ useDbQuery: (read: (db: unknown) => unknown) => read({}) }));
jest.mock('../src/repositories/training', () => ({
    getTrainingPlan: jest.fn(() => ({ since: null, weekdays: [] })),
    setDayTraining: jest.fn(),
    setTrainingSplit: jest.fn(),
    setTrainingWeekdays: jest.fn(),
}));
beforeEach(() => jest.clearAllMocks());

const WED = '2026-12-16';
const splitOn = (today: string) => splitWeek({ today, weekdays: [1, 2, 4, 5], marks: [], since: '2026-01-01', kcal: 2500, floor: 1700 });

test('changes today with a chip and a day left with a tap; days gone by do not move', async () => {
    await render(<DayTypeCard split={splitOn(WED)} today={WED} />);
    await fireEvent.press(screen.getByText(/^(Entreno|Training day)$/));
    expect(setDayTraining).toHaveBeenLastCalledWith({}, WED, true, WED);
    await fireEvent.press(screen.getByLabelText(/^(Viernes|Friday)/));
    expect(setDayTraining).toHaveBeenLastCalledWith({}, addDays(WED, 2), false, WED);
    await fireEvent.press(screen.getByLabelText(/^(Lunes|Monday)/));
    expect(setDayTraining).toHaveBeenCalledTimes(2);
});

test('says why nothing moves on the last day of the week', async () => {
    const sunday = addDays(WED, 4);
    await render(<DayTypeCard split={splitOn(sunday)} today={sunday} />);
    expect(screen.getByText(/último día de la semana|last day of the week/)).toBeTruthy();
});

test('settings: off shows no days; on, days are added and removed', async () => {
    const view = await render(<TrainingSettings />);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    await fireEvent.press(screen.getByText(/^(Repartir|Split)$/));
    expect(setTrainingSplit).toHaveBeenCalledWith({}, true, localDate());
    await view.unmount();
    (getTrainingPlan as jest.Mock).mockReturnValue({ since: WED, weekdays: [1, 4] });
    await render(<TrainingSettings />);
    await fireEvent.press(screen.getByLabelText(/^(Lunes|Monday)$/));
    expect(setTrainingWeekdays).toHaveBeenLastCalledWith({}, [4], localDate());
    await fireEvent.press(screen.getByLabelText(/^(Martes|Tuesday)$/));
    expect(setTrainingWeekdays).toHaveBeenLastCalledWith({}, [1, 4, 2], localDate());
});

test('days before the split was turned on are shown as neither training nor rest', async () => {
    const split = splitWeek({ today: WED, weekdays: [1, 2, 4, 5], marks: [], since: WED, kcal: 2500, floor: 1700 });
    await render(<DayTypeCard split={split} today={WED} />);
    expect(screen.getByLabelText(/^(Lunes: antes de activar|Monday: before the split)/)).toBeTruthy();
    expect(screen.getByText(/^(Los días sin recuadro|Days without a box)/)).toBeTruthy();
});
