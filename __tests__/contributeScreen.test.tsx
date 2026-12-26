import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import NewFood from '../src/app/alimento-nuevo';
import Contribute from '../src/app/aportar';
import { createFood } from '../src/repositories/foods';
import { sendContribution } from '../src/sources/offContribute';
import { lookupBarcode } from '../src/sources/openFoodFacts';
import { useContribution } from '../src/store/contribution';
import { loadOffAccount, saveOffAccount } from '../src/store/offAccount';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() }, useLocalSearchParams: () => mockParams }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../src/db/client', () => ({ db: {} }));
jest.mock('../src/db/useDbQuery', () => ({ useDbQuery: (read: (db: unknown) => unknown) => read({}) }));
jest.mock('../src/repositories/allergens', () => ({ getUserAllergies: () => ({ declared: true, allergens: [] }), productFacts: () => [], saveProductAllergens: jest.fn() }));
jest.mock('../src/repositories/foods', () => ({ createFood: jest.fn(() => 1), getFood: jest.fn() }));
jest.mock('../src/media/labelPhotos', () => ({ takeLabelPhoto: jest.fn(), photoFile: jest.fn() }));
jest.mock('../src/sources/openFoodFacts', () => ({ ...jest.requireActual('../src/sources/openFoodFacts'), lookupBarcode: jest.fn() }));
jest.mock('../src/sources/offContribute', () => ({ ...jest.requireActual('../src/sources/offContribute'), sendContribution: jest.fn() }));
jest.mock('../src/store/offAccount', () => ({ ...jest.requireActual('../src/store/offAccount'), loadOffAccount: jest.fn(() => null), saveOffAccount: jest.fn(), forgetOffAccount: jest.fn() }));

const values = { kcal: 50, protein: 3.6, carbs: 4.8, fat: 1.8, fiber: null };
const draft = { barcode: '5060033810033', current: null, name: 'Milk', brand: '', pack: null, per: '100g' as const, values };
const found = { barcode: '5060033810033', name: 'Whole milk', brand: null, kcal: 64, protein: 3.4, carbs: 4.7, fat: 3.6, fiber: 0, countries: [], packGrams: null, packMl: null, per: '100g', allergens: { contains: [], mayContain: [] } };
const ADD = /^(Añadir a Open Food Facts|Add to Open Food Facts)$/;
const SEND = /^(Enviar a Open Food Facts|Send to Open Food Facts)$/;
const type = (label: RegExp, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    useContribution.setState({ draft: null, sent: [] });
});

test('the form hands over only what was typed from the label', async () => {
    mockParams = { barcode: '5060033810033' };
    (lookupBarcode as jest.Mock).mockResolvedValue({ kind: 'not_found' });
    await render(<NewFood />);
    await waitFor(() => screen.getByText(ADD));
    // "rice" brings similar generic foods: their values fill the form but are not the label's.
    await type(/^(Nombre|Name)$/, 'white rice');
    await fireEvent.press((await screen.findAllByText(/^\d+ kcal · /))[0]);
    await type(/^(Proteína|Protein)$/, '7,5');
    await fireEvent.press(screen.getByText(ADD));
    expect(router.push).toHaveBeenCalledWith('/aportar');
    expect(useContribution.getState().draft?.values).toEqual({ kcal: null, protein: 7.5, carbs: null, fat: null, fiber: null });
});

test('a bottle in litres is saved from its label per 100 ml, and goes to Open Food Facts in ml', async () => {
    mockParams = { barcode: '5060033810033' };
    (lookupBarcode as jest.Mock).mockResolvedValue({ kind: 'not_found' });
    await render(<NewFood />);
    await waitFor(() => screen.getByText(ADD));
    await type(/^(Nombre|Name)$/, 'Semi skimmed milk');
    await type(/^(Contenido del envase|Pack contents)$/, '1,136');
    await fireEvent.press(screen.getByText('L'));
    screen.getByText(/^= 1\.136 ml, .*1\.170 g$/);
    for (const [label, value] of [[/^(Energía|Energy)$/, '50'], [/^(Proteína|Protein)$/, '3,6'], [/^(Carbohidratos|Carbs)$/, '4,8'], [/^(Grasa|Fat)$/, '1,8']] as const) await type(label, value);
    await fireEvent.press(screen.getByText(ADD));
    expect(useContribution.getState().draft).toMatchObject({ pack: { amount: 1136, unit: 'ml' }, per: '100ml', values: { kcal: 50, protein: 3.6 } });
    await fireEvent.press(screen.getByText(/^(Guardar alimento|Save food)$/));
    const food = (createFood as jest.Mock).mock.calls[0][1];
    expect(food.density).toBe(1.03);
    expect(food.packGrams).toBeCloseTo(1170.08);
    expect(food.kcal * food.density).toBeCloseTo(50);
});

test('ml typed as litres are pointed out and not saved', async () => {
    mockParams = { barcode: '5060033810033' };
    (lookupBarcode as jest.Mock).mockResolvedValue({ kind: 'found', product: { ...found, packMl: 1000, per: '100ml' } });
    await render(<NewFood />);
    // Litres and values per 100 ml come chosen from Open Food Facts.
    await waitFor(() => screen.getByText(/^= 1\.000 ml/));
    await type(/^(Contenido del envase|Pack contents)$/, '1136');
    screen.getByText(/1[.,]136 .*0[.,]33/);
    await fireEvent.press(screen.getByText(/^(Guardar alimento|Save food)$/));
    expect(createFood).not.toHaveBeenCalled();
});

test('an impossible value is not handed over', async () => {
    mockParams = { barcode: '5060033810033' };
    (lookupBarcode as jest.Mock).mockResolvedValue({ kind: 'not_found' });
    await render(<NewFood />);
    await waitFor(() => screen.getByText(ADD));
    await type(/^(Calorías|Calories|Energía|Energy)$/, '5000');
    await fireEvent.press(screen.getByText(ADD));
    expect(router.push).not.toHaveBeenCalled();
});

test('nothing is sent without an account, and the email is not taken as the username', async () => {
    useContribution.setState({ draft });
    await render(<Contribute />);
    await fireEvent.press(screen.getByText(SEND));
    await type(/^(Usuario|Username)$/, 'me@example.com');
    await type(/^(Contraseña|Password)$/, 'secret');
    await fireEvent.press(screen.getByText(SEND));
    expect(sendContribution).not.toHaveBeenCalled();
});

test('the account is kept once Open Food Facts accepts it, and the form then says it was sent', async () => {
    useContribution.setState({ draft });
    (sendContribution as jest.Mock).mockResolvedValueOnce({ kind: 'bad_login' }).mockResolvedValueOnce({ kind: 'sent' });
    await render(<Contribute />);
    await type(/^(Usuario|Username)$/, 'cook');
    await type(/^(Contraseña|Password)$/, 'wrong');
    await fireEvent.press(screen.getByText(SEND));
    await waitFor(() => screen.getByText(/no acepta ese usuario|does not accept that username/));
    expect(saveOffAccount).not.toHaveBeenCalled();
    await type(/^(Contraseña|Password)$/, 'secret');
    await fireEvent.press(screen.getByText(SEND));
    await waitFor(() => screen.getByText(/^(Enviado\. |Sent\. )/));
    expect(saveOffAccount).toHaveBeenCalledWith(expect.objectContaining({ user: 'cook', password: 'secret' }));
    expect(useContribution.getState().sent).toEqual(['5060033810033']);
});

test('with a saved account it only asks to send', async () => {
    (loadOffAccount as jest.Mock).mockReturnValueOnce({ user: 'cook', password: 'secret', appUuid: '1' });
    useContribution.setState({ draft });
    (sendContribution as jest.Mock).mockResolvedValueOnce({ kind: 'offline' });
    await render(<Contribute />);
    expect(screen.queryByLabelText(/^(Contraseña|Password)$/)).toBeNull();
    await fireEvent.press(screen.getByText(SEND));
    await waitFor(() => screen.getByText(/^(Sin conexión|Could not reach)/));
    expect(useContribution.getState().sent).toEqual([]);
});
