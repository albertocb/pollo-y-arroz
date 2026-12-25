import { fireEvent, render, screen } from '@testing-library/react-native';
import ProfileScreen from '../src/app/(tabs)/perfil';
import { saveProfile } from '../src/repositories/profile';
import { listWeighIns } from '../src/repositories/weighIns';
import { logWeighIn } from '../src/sharing/weight';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../src/repositories/allergens', () => ({ getUserAllergies: () => ({ declared: true, allergens: [] }), checkFoods: () => [], checkEach: () => new Map(), productFacts: () => [], saveProductAllergens: jest.fn() }));
jest.mock('../src/db/client', () => ({ db: {} }));
jest.mock('../src/db/useDbQuery', () => ({ useDbQuery: (read: (db: unknown) => unknown) => read({}) }));
jest.mock('../src/backup/backup', () => ({ useLastBackup: () => null }));
jest.mock('../src/sharing/earnBurn', () => ({ canShare: () => false, useSharing: () => false, setSharing: jest.fn() }));
jest.mock('../src/repositories/targets', () => ({ targetsWithData: () => ({ targets: null }) }));
jest.mock('../src/repositories/weighIns', () => ({ listWeighIns: jest.fn() }));
jest.mock('../src/sharing/weight', () => ({ logWeighIn: jest.fn(), useWeightSharing: () => false }));
jest.mock('../src/repositories/profile', () => ({
    getProfile: () => ({ sex: 'male', birthDate: '1996-06-15', heightCm: 178, activity: 'moderate', phase: 'maintain', ratePctPerWeek: 0, bodyFatPct: null, bodyFatMethod: null }),
    saveProfile: jest.fn(),
}));

const weighed = (kg: number) => (listWeighIns as jest.Mock).mockReturnValue([{ date: '2026-12-23', kg }]);
const save = () => fireEvent.press(screen.getByText(/^(Guardar|Save)( .*)?$/));
beforeEach(() => jest.clearAllMocks());

test('saving other data keeps a weight saved in Progress after Profile was opened', async () => {
    weighed(82);
    const view = await render(<ProfileScreen />);
    expect(screen.getByDisplayValue(/^82/)).toBeTruthy();
    weighed(79);
    await view.rerender(<ProfileScreen />);
    await fireEvent.press(screen.getByText(/^(Alta|High)/));
    await save();
    expect(saveProfile).toHaveBeenCalledTimes(1);
    expect(logWeighIn).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue(/^79/)).toBeTruthy();
});

test('a weight typed in Profile is saved', async () => {
    weighed(82);
    await render(<ProfileScreen />);
    await fireEvent.changeText(screen.getByDisplayValue(/^82/), '81,5');
    await save();
    expect(logWeighIn).toHaveBeenCalledWith({}, expect.any(String), 81.5);
});
