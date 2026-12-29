import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { read } from 'shared-compra-contract';
import Review from '../src/app/revisar-compra';
import { PurchaseBanner } from '../src/components/PurchaseBanner';
import { t } from '../src/i18n';
import { acceptKnown, acceptPurchase, listPending } from '../src/repositories/purchases';
import { readPurchases, usePurchases } from '../src/sharing/buenRollo';
import { usePurchaseLink } from '../src/store/purchaseLink';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() } }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('shared-compra-contract', () => ({ read: jest.fn(async () => ({ status: 'ok', rows: [] })), watch: jest.fn(() => null) }));
jest.mock('../src/db/client', () => ({ db: {} }));
jest.mock('../src/db/useDbQuery', () => ({ useDbQuery: (query: (db: unknown) => unknown) => query({}) }));
jest.mock('../src/repositories/allergens', () => ({ checkEach: jest.fn(() => new Map()), checkFoods: jest.fn(() => []) }));
jest.mock('../src/repositories/foods', () => ({ getFood: jest.fn(() => ({ name: 'Plátano' })) }));
jest.mock('../src/repositories/purchases', () => ({
    listPending: jest.fn(() => []),
    foodsById: jest.fn(() => new Map([[7, { id: 7, name: 'Zanahoria', kcal: 41, protein: 0.9, state: 'raw', source: 'x' }]])),
    checkProduct: jest.fn(() => []),
    checkSameFood: jest.fn(() => []),
    foodFromSuggestion: jest.fn(() => 42),
    acceptPurchase: jest.fn(),
    acceptKnown: jest.fn(),
    ignoreProduct: jest.fn(),
    stopIgnoring: jest.fn(),
    dismissShop: jest.fn(),
}));

const item = (id: string, receipt_name: string, match: object) => ({ key: id, product: { product_id: id, supermarket_id: 'azul', supermarket_name: 'Azul', code: null, receipt_name, display_name: null, size_value: null, size_unit: null }, purchaseIds: [id], purchasedOn: '2026-12-28', quantity: 1, weightG: null, match });
const banana = item('a', 'BANANAS 6PK', { kind: 'new' });
const carrots = item('b', 'CARROTS', { kind: 'known', foodId: 7, use: 'cook' });
const odd = item('c', 'ZZGLORP', { kind: 'new' });
const shop = { key: 's', supermarketName: 'Azul', date: '2026-12-28', items: [banana, carrots, odd], ignored: [] };

beforeEach(() => {
    jest.clearAllMocks();
    (listPending as jest.Mock).mockReturnValue([]);
    usePurchases.setState({ products: [], purchases: [], status: null });
});

test('known products go in together, a sure one is proposed, and the rest is asked', async () => {
    (listPending as jest.Mock).mockReturnValue([shop]);
    await render(<Review />);
    await fireEvent.press(screen.getByText(t('receipt.addKnownOne')));
    expect(acceptKnown).toHaveBeenCalledWith({}, [carrots]);

    // The suggestions are worked out one at a time after drawing.
    const yes = await screen.findByText(t('receipt.yes'));
    await fireEvent.press(screen.getAllByText(t('receipt.useEat'))[0]);
    await fireEvent.press(yes);
    expect(acceptPurchase).toHaveBeenCalledWith({}, banana, 42, 'eat');

    expect(screen.getAllByText(t('receipt.yes'))).toHaveLength(1);
    await fireEvent.press(screen.getByText(t('receipt.search')));
    expect(usePurchaseLink.getState().item).toBe(odd);
    expect(router.push).toHaveBeenCalledWith('/elegir-alimento');
});

test('without anything from Buen Rollo the banner is not there, and the screen says what is missing', async () => {
    (read as jest.Mock).mockResolvedValue({ status: 'not_installed', rows: [] });
    await render(
        <>
            <PurchaseBanner />
            <Review />
        </>,
    );
    expect(await screen.findByText(t('receipt.notShared'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: new RegExp(t('receipt.banner', { shop: '' }).trim()) })).toBeNull();
});

test('a passing error keeps the shop already read; a refusal clears it', async () => {
    const rows = [{ purchase_id: 'x' }];
    (read as jest.Mock).mockResolvedValue({ status: 'ok', rows });
    await act(readPurchases);
    expect(usePurchases.getState()).toMatchObject({ status: 'ok', purchases: rows });
    (read as jest.Mock).mockRejectedValueOnce(new Error('x'));
    await act(readPurchases);
    expect(usePurchases.getState()).toMatchObject({ status: 'error', purchases: rows });
    (read as jest.Mock).mockResolvedValue({ status: 'denied', rows: [] });
    await act(readPurchases);
    expect(usePurchases.getState()).toMatchObject({ status: 'denied', purchases: [] });
});
