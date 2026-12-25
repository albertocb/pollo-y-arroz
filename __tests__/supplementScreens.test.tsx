import { fireEvent, render, screen } from '@testing-library/react-native';
import IntakeScreen from '../src/app/toma';
import Supplement from '../src/app/suplemento';
import { INTAKE_KINDS } from '../src/db/schema';
import { archiveIntakeItem, deleteIntake, getIntake, getIntakeItem, saveIntakeItem } from '../src/repositories/intakes';
import * as dialog from '../src/store/dialog';

// These open the real screens as the app builds them (React Compiler included): the
// compiler reads during render what a closure reads later, so a `saved!` can crash.
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useLocalSearchParams: () => mockParams }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../src/repositories/allergens', () => ({ getUserAllergies: () => ({ declared: true, allergens: [] }), checkFoods: () => [], checkEach: () => new Map(), productFacts: () => [], saveProductAllergens: jest.fn() }));
jest.mock('../src/db/client', () => ({ db: {} }));
jest.mock('../src/db/useDbQuery', () => ({ useDbQuery: (read: (db: unknown) => unknown) => read({}) }));
jest.mock('../src/repositories/foods', () => ({ getFood: jest.fn(), searchFoods: jest.fn(() => []) }));
jest.mock('../src/repositories/intakes');

const creatine = { id: 7, name: 'Mi creatina', kind: 'creatine', dosesPerDay: 1, waterMl: null, caffeineMg: null, creatineG: 5, collagenG: null, vitaminCMg: null, vitaminDUg: null, foodId: null, foodGrams: null };

/** Presses the destructive button of the last confirmation shown. */
const confirmLast = (alert: jest.SpyInstance) => alert.mock.calls.at(-1)[2].at(-1).onPress();

beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
});

test.each(INTAKE_KINDS)('the empty form of %s opens', async (kind) => {
    mockParams = { kind };
    await render(<Supplement />);
    expect(screen.getByText(/^(Guardar|Save)/)).toBeTruthy();
});

test('a new coffee is saved with its default amounts', async () => {
    mockParams = { kind: 'caffeine' };
    await render(<Supplement />);
    await fireEvent.press(screen.getByText(/^(Guardar|Save)/));
    expect(saveIntakeItem).toHaveBeenCalledWith({}, expect.objectContaining({ kind: 'caffeine', caffeineMg: expect.any(Number) }), undefined);
});

test('changing the unit of vitamin D keeps the dose', async () => {
    (getIntakeItem as jest.Mock).mockReturnValueOnce({ ...creatine, name: 'D3', kind: 'vitamin_d', creatineG: null, vitaminDUg: 25 });
    mockParams = { id: '7' };
    await render(<Supplement />);
    await fireEvent.press(screen.getByText(/^(UI|IU)$/));
    expect(screen.getByDisplayValue('1000')).toBeTruthy();
    await fireEvent.press(screen.getByText(/^(Guardar|Save)/));
    expect(saveIntakeItem).toHaveBeenLastCalledWith({}, expect.objectContaining({ vitaminDUg: 25 }), 7);
    await fireEvent.press(screen.getByText('µg'));
    expect(screen.getByDisplayValue('25')).toBeTruthy();
});

test('a saved supplement can be removed, after confirming', async () => {
    const alert = jest.spyOn(dialog, 'showDialog').mockImplementation(() => {});
    (getIntakeItem as jest.Mock).mockReturnValue(creatine);
    mockParams = { id: '7' };
    await render(<Supplement />);
    await fireEvent.press(screen.getByText(/^(Quitar|Remove)/));
    expect(archiveIntakeItem).not.toHaveBeenCalled();
    confirmLast(alert);
    expect(archiveIntakeItem).toHaveBeenCalledWith({}, 7);
});

test('an intake opens new and already logged, and the logged one can be deleted', async () => {
    const alert = jest.spyOn(dialog, 'showDialog').mockImplementation(() => {});
    const { unmount } = await render(<IntakeScreen />);
    await unmount();
    (getIntake as jest.Mock).mockReturnValue({ ...creatine, id: 3, itemId: 7, doses: 1, date: '2026-12-20', time: '18:30', logEntryId: null });
    mockParams = { intakeId: '3' };
    await render(<IntakeScreen />);
    await fireEvent.press(screen.getByText(/^(Borrar|Eliminar|Delete)/));
    confirmLast(alert);
    expect(deleteIntake).toHaveBeenCalledWith({}, 3);
});
