import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Edit from '../src/app/receta-editar';
import Ingredients from '../src/app/receta-ingredientes';
import Line from '../src/app/receta-linea';
import Sheet from '../src/app/receta/[id]';
import NewBatch from '../src/app/lote-nuevo';
import type { RecipeLine } from '../src/domain/recipes/lines';
import { t } from '../src/i18n';
import { createBatch } from '../src/repositories/batches';
import { findForRecipe } from '../src/repositories/foods';
import { createRecipe, getRecipe } from '../src/repositories/recipes';
import { useBatchDraft, useRecipeDraft } from '../src/store/batchDraft';
import { sheet } from '../src/theme/theme';

// The real screens as the app builds them, over a pretend database.
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() }, useLocalSearchParams: () => mockParams }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('../src/db/client', () => ({ db: {} }));
jest.mock('../src/db/useDbQuery', () => ({ useDbQuery: (read: (db: unknown) => unknown) => read({}) }));
jest.mock('../src/media/recipePhotos', () => ({ deleteRecipePhoto: jest.fn(), pickRecipePhoto: jest.fn() }));
jest.mock('../src/repositories/allergens', () => ({ checkFoods: jest.fn(() => []), checkEach: () => new Map() }));
jest.mock('../src/repositories/foods', () => ({ findForRecipe: jest.fn(() => []), foodFromTable: jest.fn(), getFood: jest.fn() }));
jest.mock('../src/repositories/batches', () => ({ createBatch: jest.fn(() => 1) }));
jest.mock('../src/repositories/recipes', () => ({ createRecipe: jest.fn(() => 9), updateRecipe: jest.fn(), getRecipe: jest.fn(), ownKinds: () => [], deleteRecipe: jest.fn(), setRecipeAmounts: jest.fn() }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

const chickpeas = { id: 1, name: 'Garbanzos', state: 'raw', kcal: 378, protein: 20, carbs: 50, fat: 6, fiber: 12, fiberKnown: true, density: null, genericKey: 'chickpeas_raw', source: 'x', brand: null };
const line = (l: Partial<RecipeLine>): RecipeLine => ({ stage: null, foodId: null, name: 'sal', state: null, rawGrams: null, measure: null, format: null, estimated: false, optional: false, kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, fiberKnown: true, density: null, ...l });
const weighed = (l: Partial<RecipeLine>) => line({ foodId: 1, name: 'Garbanzos', state: 'raw', rawGrams: 500, kcal: 378, ...l });
const saved = (r: object) => ({ id: 9, name: 'Garbanzos', notes: null, photoUri: null, freezes: null, kind: null, servingsMin: null, servingsMax: null, tins: null, tinCm: null, ovenC: null, ovenFanC: null, stages: [], ingredients: [weighed({})], total: { kcal: 1890, protein: 100, carbs: 250, fat: 30, fiber: 60, fiberPartial: false }, timesCooked: 0, lastBatch: null, ...r });
const stage = (name: string, more = {}) => ({ name, instructions: null, minutesMin: null, minutesMax: null, unattended: false, doneWhen: null, ...more });

beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    useRecipeDraft.getState().reset();
    useBatchDraft.getState().reset();
});

test('a recipe with a name and one ingredient has no empty sections', async () => {
    mockParams = { id: '9' };
    (getRecipe as jest.Mock).mockReturnValue(saved({}));
    await render(<Sheet />);
    expect(screen.getByText(t('sheet.ingredients'))).toBeTruthy();
    expect(screen.getByText(t('sheet.kcalTotal', { n: '1.890' }))).toBeTruthy();
    for (const absent of ['sheet.howTo', 'sheet.notes', 'sheet.notCounted', 'recipe.lastBatch'] as const) expect(screen.queryByText(t(absent))).toBeNull();
});

test('the sheet groups by stage, with one colour in ingredients and steps, and gives ranges', async () => {
    mockParams = { id: '9' };
    (getRecipe as jest.Mock).mockReturnValue(
        saved({
            servingsMin: 8,
            servingsMax: 10,
            ovenC: 180,
            ovenFanC: 160,
            notes: 'Mejor al día siguiente.',
            stages: [stage('Olla', { minutesMin: 24, minutesMax: 24, unattended: true }), stage('Repartir', { minutesMin: 5, minutesMax: 10, doneWhen: 'está templado' })],
            ingredients: [weighed({ stage: 0, format: 'remojados' }), line({ stage: 0, name: 'laurel', measure: '2 hojas' }), line({ stage: 1, name: 'pimienta', measure: 'al gusto' }), weighed({ stage: 1, measure: '2 medianas', estimated: true, optional: true })],
        }),
    );
    await render(<Sheet />);
    expect(screen.getByText([t('sheet.servings', { n: `8 ${t('sheet.to')} 10` }), t('sheet.minutes', { n: `29 ${t('sheet.to')} 34` }), t('sheet.kcalPerServing', { n: `190 ${t('sheet.to')} 240` })].join(' · '))).toBeTruthy();
    expect(screen.getByText(t('sheet.ovenBoth', { c: 180, fan: 160 }))).toBeTruthy();
    expect(screen.getByText(/2 hojas\s+laurel/)).toBeTruthy();
    expect(screen.getByText('pimienta, al gusto')).toBeTruthy();
    expect(screen.getByText(/2 medianas \(~500 g\)/)).toBeTruthy();
    expect(screen.getByText(t('sheet.doneWhen', { sign: 'está templado' }))).toBeTruthy();
    expect(screen.getAllByText('Olla')).toHaveLength(2);
    expect(screen.getByText(t('sheet.notCounted'))).toBeTruthy();
    expect(new Set(sheet.markers).size).toBe(6);
});

test('picking a kind brings its stages, and a second kind asks once something is written', async () => {
    await render(<Edit />);
    await fireEvent.press(screen.getByText(t('kind.stew')));
    expect(useRecipeDraft.getState().stages.map((s) => s.name)).toEqual((['pressure', 'prep', 'brown', 'sofrito', 'combine', 'portion'] as const).map((k) => t(`stage.${k}`)));
    await fireEvent.press(screen.getByText(t('kind.griddle')));
    expect(useRecipeDraft.getState().stages).toHaveLength(4);
    await act(() => useRecipeDraft.getState().setStage(1, { instructions: 'Cortar' }));
    await fireEvent.press(screen.getByText(t('kind.cake')));
    expect(useRecipeDraft.getState().stages).toHaveLength(4);
    // The same stage can be added again, and moved.
    await fireEvent.press(screen.getByLabelText(`${t('recipeEdit.addStage')}: ${t('stage.bake')}`));
    await act(() => useRecipeDraft.getState().moveStage(5, -1));
    expect(useRecipeDraft.getState().stages.map((s) => s.key)).toEqual([1, 2, 3, 5, 4]);
});

test('ingredients are written one after another: a line and a tap', async () => {
    (findForRecipe as jest.Mock).mockReturnValue([chickpeas]);
    await act(() => {
        useRecipeDraft.getState().copyStages([{ name: 'Olla', unattended: true }, { name: 'Juntar', unattended: false }]);
        useRecipeDraft.getState().setActiveStage(1);
    });
    await render(<Ingredients />);
    const box = screen.getByLabelText(t('line.write'));
    await fireEvent.changeText(box, '600 g garbanzos, remojados');
    await fireEvent.press(screen.getByText('Garbanzos'));
    expect(useRecipeDraft.getState().lineText).toBe('');
    await fireEvent.changeText(box, '2 hojas laurel');
    await fireEvent.press(screen.getByText(t('line.onlyText', { name: 'laurel' })));
    await fireEvent.press(screen.getByText(t('line.next', { name: 'Juntar' })));
    await fireEvent.changeText(box, 'garbanzos');
    await fireEvent.press(screen.getByText('Garbanzos'));
    expect(useRecipeDraft.getState().ingredients.map((i) => [i.stage, i.foodId, i.rawGrams, i.measure, i.format])).toEqual([[1, 1, '600', '', 'remojados'], [1, null, '', '2 hojas', ''], [2, 1, '', '', '']]);
});

test('a food without grams stops the saving until it is said that it goes unweighed', async () => {
    await act(() => {
        useRecipeDraft.getState().setName('Prueba');
        useRecipeDraft.getState().addLine({ ...weighed({}), state: 'raw', rawGrams: '', measure: '1 cda.', format: '' });
    });
    const { unmount } = await render(<Edit />);
    await fireEvent.press(screen.getByText(t('recipeEdit.save')));
    expect(createRecipe).not.toHaveBeenCalled();
    expect(screen.getByText(t('recipeEdit.errorGrams', { name: 'Garbanzos' }))).toBeTruthy();
    await unmount();
    mockParams = { index: '0' };
    const editor = await render(<Line />);
    await fireEvent.press(screen.getByText(t('line.unweighed')));
    await editor.unmount();
    await render(<Edit />);
    await fireEvent.press(screen.getByText(t('recipeEdit.save')));
    expect(createRecipe).toHaveBeenCalledWith({}, expect.objectContaining({ name: 'Prueba', ingredients: [expect.objectContaining({ foodId: 1, rawGrams: null, measure: '1 cda.' })] }));
});

test('cooking leaves optional things out until they are ticked, and keeps what is not weighed', async () => {
    const recipe = saved({ ingredients: [weighed({}), line({}), weighed({ foodId: 2, name: 'Coco', rawGrams: 20, optional: true })] });
    (getRecipe as jest.Mock).mockReturnValue(recipe);
    await act(() => {
        useBatchDraft.getState().startFromRecipe({ id: 9, name: 'Garbanzos', portions: null, ingredients: recipe.ingredients });
        useBatchDraft.getState().setCookedGrams('900');
    });
    await render(<NewBatch />);
    await fireEvent.press(screen.getByText('Coco'));
    // Scaling starts the amounts again, not what was ticked.
    await fireEvent.press(screen.getByText('×2'));
    await fireEvent.press(screen.getByText(t('batchNew.save')));
    expect(createBatch).toHaveBeenCalledWith({}, expect.objectContaining({ recipeScale: 2, ingredients: [{ foodId: 1, rawGrams: 1000, optional: false }, { foodId: 2, rawGrams: 40, optional: true }], extras: [expect.objectContaining({ name: 'sal', foodId: null })] }));
});

test('without allergies, neither the sheet, an ingredient nor a batch says a word about them', async () => {
    // checkFoods finds nothing for who has marked none: see tests/recipeStages.test.js.
    const recipe = saved({ ingredients: [weighed({}), line({}), line({ name: 'mantequilla para los moldes' })] });
    (getRecipe as jest.Mock).mockReturnValue(recipe);
    const silent = () => expect(screen.queryAllByText(/al[eé]rg|allerg|etiqueta|label|confirmar|confirmed/i)).toHaveLength(0);
    mockParams = { id: '9' };
    const page = await render(<Sheet />);
    silent();
    await page.unmount();
    await act(() => {
        useRecipeDraft.getState().addLine({ ...line({}), rawGrams: '', measure: '', format: '' } as never);
        useBatchDraft.getState().startFromRecipe({ id: 9, name: 'Garbanzos', portions: null, ingredients: recipe.ingredients });
    });
    mockParams = { index: '0' };
    const editor = await render(<Line />);
    expect(screen.getByText(t('line.textHint'))).toBeTruthy();
    silent();
    await editor.unmount();
    await render(<NewBatch />);
    expect(screen.getByText(t('batchNew.unweighedHint'))).toBeTruthy();
    silent();
});
