import { fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Allergies from '../src/app/alergias';
import Label from '../src/app/etiqueta';
import { alertLabel } from '../src/components/allergenLabels';
import { AllergenNotice } from '../src/components/AllergenNotice';
import { confirmAllergens } from '../src/components/confirmAllergens';
import type { Finding } from '../src/domain/allergens/allergens';
import { foodChecks, getUserAllergies, saveLabel, saveUserAllergies } from '../src/repositories/allergens';
import { getProfile } from '../src/repositories/profile';
import * as dialog from '../src/store/dialog';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), dismissTo: jest.fn() }, useLocalSearchParams: jest.fn(() => ({})) }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../src/db/client', () => ({ db: {} }));
jest.mock('../src/repositories/allergens', () => ({ getUserAllergies: jest.fn(), saveUserAllergies: jest.fn(), foodChecks: jest.fn(), saveLabel: jest.fn() }));
jest.mock('../src/repositories/profile', () => ({ getProfile: jest.fn() }));

const alert = jest.spyOn(dialog, 'showDialog').mockImplementation(() => {});
/** Presses a button of the last question asked: 0 goes back, 1 says yes. */
const answer = (n: number) => alert.mock.calls.at(-1)![2]![n].onPress?.();

beforeEach(() => {
    jest.clearAllMocks();
    (getUserAllergies as jest.Mock).mockReturnValue({ declared: false, allergens: [] });
    (getProfile as jest.Mock).mockReturnValue(undefined);
    (useLocalSearchParams as jest.Mock).mockReturnValue({ setup: '1' });
});

test('first use: shows the 14 and «None»; it asks before saving, then goes to the profile', async () => {
    await render(<Allergies />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(14);
    await fireEvent.press(screen.getByText(/^(Ninguna|None)$/));
    expect(saveUserAllergies).not.toHaveBeenCalled();
    answer(1);
    expect(saveUserAllergies).toHaveBeenCalledWith({}, []);
    expect(router.dismissTo).toHaveBeenCalledWith('/perfil');
});

test('marks some, and who already had a profile goes back to where they were', async () => {
    (getProfile as jest.Mock).mockReturnValue({ sex: 'male' });
    await render(<Allergies />);
    await fireEvent.press(screen.getByLabelText(/^(Leche|Milk)$/));
    await fireEvent.press(screen.getByLabelText(/^(Pescado|Fish)$/));
    await fireEvent.press(screen.getByLabelText(/^(Pescado|Fish)$/));
    await fireEvent.press(screen.getByText(/\(1\)$/));
    answer(1);
    expect(saveUserAllergies).toHaveBeenCalledWith({}, [{ allergen: 'milk', traces: true }]);
    expect(router.back).toHaveBeenCalled();
});

test('from Profile, traces can be turned off', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
    (getUserAllergies as jest.Mock).mockReturnValue({ declared: true, allergens: [{ allergen: 'milk', traces: true }] });
    await render(<Allergies />);
    await fireEvent.press(screen.getByText(/^(No avisar|Do not warn)$/));
    await fireEvent.press(screen.getByText(/^(Guardar|Save)$/));
    answer(1);
    expect(saveUserAllergies).toHaveBeenCalledWith({}, [{ allergen: 'milk', traces: false }]);
});

test('the label starts with what is known, cycles with taps and is saved only after asking', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ foodId: '7' });
    (foodChecks as jest.Mock).mockReturnValue([{ id: 7, name: 'Pan', generic: { contains: ['gluten'], rest: 'unconfirmed' }, facts: [{ allergen: 'milk', presence: 'contains', source: 'off', checkedOn: '2026-12-24' }] }]);
    await render(<Label />);
    // Bread is made of wheat: that one does not move.
    await fireEvent.press(screen.getByLabelText(/^Gluten: /));
    await fireEvent.press(screen.getByLabelText(/^(Leche|Milk): (Contiene|Contains)$/));
    await fireEvent.press(screen.getByLabelText(/^(Soja|Soya)$/));
    await fireEvent.press(screen.getByText(/^(He leído|I have read)/));
    expect(saveLabel).not.toHaveBeenCalled();
    answer(1);
    expect(saveLabel).toHaveBeenCalledWith({}, 7, { gluten: 'contains', milk: 'may_contain', soybeans: 'contains' });
});

const finding = (status: Finding['status'], foods = [{ id: 7, name: 'Pesto' }]): Finding => ({ allergen: 'milk', status, foods, checkedOn: null });

test('asks before adding what has an allergen, and only then', () => {
    const go = jest.fn();
    confirmAllergens([finding('unconfirmed')], 'Pesto', go);
    expect(go).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
    confirmAllergens([finding('contains')], 'Pesto', go);
    expect(go).toHaveBeenCalledTimes(1);
    answer(1);
    expect(go).toHaveBeenCalledTimes(2);
});

test('in a list, allergens from the same ingredient share a line', () => {
    const sauce = { id: 1, name: 'Salsa' };
    const likely = (allergen: Finding['allergen']): Finding => ({ allergen, status: 'unconfirmed', foods: [sauce], checkedOn: null, likely: [sauce] });
    const label = alertLabel([finding('contains'), likely('peanuts'), likely('soybeans'), likely('sesame')], true);
    expect(label).toMatch(/^(Contiene leche|Contains milk): Pesto · (Probablemente lleva cacahuete, soja y sésamo \(sin confirmar\)|Probably contains .+, .+ and .+ \(not confirmed\)): Salsa$/);
});

test('a dish names every ingredient that warns, and offers to read the label of the likely one', async () => {
    const mixed: Finding = { ...finding('contains', [{ id: 1, name: 'Mantequilla' }]), likely: [{ id: 2, name: 'Batido' }], mayContain: [{ id: 3, name: 'Galletas' }] };
    expect(alertLabel([mixed], true)).toMatch(/^(Contiene|Contains) .+: Mantequilla · (Probablemente|Probably) .+: Batido · (Puede contener|May contain) .+: Galletas$/);
    // Named like its main ingredient, the batch still says what else is in it.
    confirmAllergens([mixed], 'Mantequilla', jest.fn());
    expect(alert.mock.calls.at(-1)![1]).toContain('Batido');
    await render(<AllergenNotice findings={[mixed]} />);
    expect(screen.getAllByText(/^(Revisar etiqueta|Go through the label): /)).toHaveLength(1);
});

test('for a batch, the question says which ingredient it is; for a food, it does not repeat its name', () => {
    const body = () => alert.mock.calls.at(-1)![1];
    confirmAllergens([finding('contains')], 'Macarrones', jest.fn());
    expect(body()).toMatch(/^(Contiene leche|Contains milk): Pesto\n/);
    confirmAllergens([finding('contains')], 'Pesto', jest.fn());
    expect(body()).toMatch(/^(Contiene leche|Contains milk)\n/);
});

test('the notice names the ingredient of a dish and offers to read its label', async () => {
    const view = await render(<AllergenNotice findings={[finding('contains')]} />);
    expect(screen.getByText(/^(Contiene leche|Contains milk): Pesto$/)).toBeTruthy();
    await view.unmount();
    await render(<AllergenNotice findings={[finding('unconfirmed')]} />);
    await fireEvent.press(screen.getByText(/^(Revisar etiqueta|Go through the label): Pesto$/));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/etiqueta', params: { foodId: 7 } });
});

test('nothing is shown to who has no allergies', async () => {
    await render(<AllergenNotice findings={[]} foodId={7} />);
    expect(screen.toJSON()).toBeNull();
});

test('what is likely warns, is not said twice, and is asked before adding', async () => {
    await render(<AllergenNotice findings={[{ ...finding('unconfirmed', [{ id: 7, name: 'Skimmed Milk' }]), likely: [{ id: 7, name: 'Skimmed Milk' }] }]} foodId={7} />);
    expect(screen.getByText(/^(Probablemente lleva leche|Probably contains milk) \(/)).toBeTruthy();
    expect(screen.queryByText(/^(Sin confirmar si lleva|Not confirmed whether)/)).toBeNull();
    expect(screen.getByText(/^(Revisar etiqueta|Go through the label)$/)).toBeTruthy();
    const go = jest.fn();
    confirmAllergens([{ ...finding('unconfirmed'), likely: [{ id: 7, name: 'Pesto' }] }], 'Pesto', go);
    expect(go).not.toHaveBeenCalled();
    answer(1);
    expect(go).toHaveBeenCalled();
});
