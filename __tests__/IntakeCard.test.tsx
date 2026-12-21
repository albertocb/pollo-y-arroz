import { fireEvent, render, screen } from '@testing-library/react-native';
import { IntakeCard } from '../src/components/IntakeCard';
import type { IntakeDay, IntakeItem } from '../src/repositories/intakes';

// The icon font loads through expo-asset, which only exists in the bundled app.
jest.mock('@expo/vector-icons/Ionicons', () => () => null);

const item = (id: number, name: string, dosesPerDay = 1) => ({ id, name, dosesPerDay }) as IntakeItem;
const empty: IntakeDay = { water: { ml: 0, target: 2000 }, caffeine: null, caffeineItems: [], supplements: [], vitaminDHigh: false };
const handlers = () => ({ onWater: jest.fn(), onOtherWater: jest.fn(), onTake: jest.fn(), onAdjust: jest.fn(), onSeeAll: jest.fn(), onSetUp: jest.fn() });

test('with nothing set up it offers water and a way to add the rest', async () => {
    const on = handlers();
    await render(<IntakeCard day={empty} undo={null} {...on} />);
    expect(screen.queryByText(/mg, /)).toBeNull();
    await fireEvent.press(screen.getByText('+250 ml'));
    expect(on.onWater).toHaveBeenCalledWith(250);
    await fireEvent.press(screen.getByText(/Añadir café|Add coffee/));
    expect(on.onSetUp).toHaveBeenCalled();
});

test('one button per item: a tap logs it and says whether it was already done; a long press adjusts it', async () => {
    const on = handlers();
    const creatine = item(1, 'Creatina');
    const c = item(2, 'Vitamina C', 2);
    const day: IntakeDay = { ...empty, supplements: [{ item: creatine, doses: 1, done: true }, { item: c, doses: 1, done: false }] };
    const undo = { name: 'Creatina', onUndo: jest.fn() };
    await render(<IntakeCard day={day} undo={undo} {...on} />);
    await fireEvent.press(screen.getByLabelText('Creatina'));
    expect(on.onTake).toHaveBeenCalledWith(creatine, true);
    await fireEvent(screen.getByLabelText('Vitamina C 1/2'), 'longPress');
    expect(on.onAdjust).toHaveBeenCalledWith(c);
    await fireEvent.press(screen.getByText(/Deshacer|Undo/));
    expect(undo.onUndo).toHaveBeenCalled();
});

test('over the caffeine limit it says so', async () => {
    const coffee = item(3, 'Café');
    await render(<IntakeCard day={{ ...empty, caffeine: { mg: 428, limit: 400, level: 'over', bigDose: false }, caffeineItems: [coffee] }} undo={null} {...handlers()} />);
    expect(screen.getByText(/Has pasado tu límite|You are over your limit/)).toBeTruthy();
});
