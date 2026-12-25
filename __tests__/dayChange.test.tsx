import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';
import Progress from '../src/app/(tabs)/progreso';
import { AppText } from '../src/components/AppText';
import { useToday } from '../src/hooks/useToday';
import { listWeighIns } from '../src/repositories/weighIns';
import { logWeighIn } from '../src/sharing/weight';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../src/db/client', () => ({ db: {} }));
jest.mock('../src/db/useDbQuery', () => ({ useDbQuery: (read: (db: unknown) => unknown) => read({}) }));
jest.mock('../src/repositories/weighIns', () => ({ listWeighIns: jest.fn(() => [{ date: '2026-12-23', kg: 80 }]) }));
jest.mock('../src/sharing/weight', () => ({ logWeighIn: jest.fn(), removeWeighIn: jest.fn() }));
jest.mock('../src/repositories/profile', () => ({ getProfile: jest.fn() }));
jest.mock('../src/repositories/targets', () => ({ currentTargets: jest.fn(() => null) }));
jest.mock('../src/repositories/log', () => ({ proteinByDay: jest.fn(() => []), kcalByDay: jest.fn(() => []) }));

// Built like the app, React Compiler included: it is what froze the date.
function Clock() {
    const today = useToday();
    return <AppText>{today}</AppText>;
}

let toFront: () => void;
beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 23, 23, 50) });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
        toFront = () => listener('active');
        return { remove: jest.fn() } as never;
    });
});
afterEach(() => jest.useRealTimers());

test('a screen left open moves to the new day at midnight, and again the next one', async () => {
    await render(<Clock />);
    expect(screen.getByText('2026-12-23')).toBeTruthy();
    await act(async () => void jest.advanceTimersByTime(11 * 60_000));
    expect(screen.getByText('2026-12-24')).toBeTruthy();
    await act(async () => void jest.advanceTimersByTime(24 * 3_600_000));
    expect(screen.getByText('2026-12-25')).toBeTruthy();
});

test('coming back to the app on another day shows that day', async () => {
    await render(<Clock />);
    jest.setSystemTime(new Date(2026, 11, 27, 9, 0));
    await act(async () => toFront());
    expect(screen.getByText('2026-12-27')).toBeTruthy();
});

test('the weight typed after a day change is saved on the new day, with the field empty at first', async () => {
    await render(<Progress />);
    expect(screen.getByDisplayValue(/^80/)).toBeTruthy();
    jest.setSystemTime(new Date(2026, 11, 24, 8, 0));
    await act(async () => toFront());
    expect(screen.queryByDisplayValue(/^80/)).toBeNull();
    await fireEvent.changeText(screen.getByPlaceholderText('75,0'), '79,5');
    await fireEvent.press(screen.getByText(/^(Guardar|Save)/));
    expect(logWeighIn).toHaveBeenCalledWith({}, '2026-12-24', 79.5);
});

test('a weight that arrives from another app shows in the field, and is not saved again by itself', async () => {
    const view = await render(<Progress />);
    (listWeighIns as jest.Mock).mockReturnValue([{ date: '2026-12-23', kg: 78.4 }]);
    await view.rerender(<Progress />);
    expect(screen.getByDisplayValue(/^78/)).toBeTruthy();
    (logWeighIn as jest.Mock).mockClear();
    await fireEvent.press(screen.getByText(/^(Guardar|Save)/));
    expect(logWeighIn).not.toHaveBeenCalled();
});
