import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import BackupScreen from '../src/app/copia';
import { pickBackup, restoreBackup, saveBackup, setLastBackup, shareBackup, undoBackup } from '../src/backup/backup';
import { BackupError, makeBackup } from '../src/repositories/backup';
import * as dialog from '../src/store/dialog';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../src/db/client', () => ({ db: {} }));
jest.mock('../src/backup/backup', () => ({
    BackupError: jest.requireActual('../src/repositories/backup').BackupError,
    useLastBackup: (pick: (s: { at: string | null }) => unknown) => pick({ at: null }),
    pickBackup: jest.fn(),
    restoreBackup: jest.fn(async () => {}),
    saveBackup: jest.fn(async () => true),
    setLastBackup: jest.fn(),
    shareBackup: jest.fn(async () => '2026-12-22T19:10:00.000Z'),
    undoBackup: jest.fn(async () => null),
}));

const backup = makeBackup({ schema: 10, createdAt: '2026-12-22T19:10:00.000Z', appVersion: '0.6.0', settings: {}, photos: {}, tables: { log_entries: [{ date: '2026-12-20' }], recipes: [{ id: 1 }, { id: 2 }] } });
let alert: jest.SpyInstance;
beforeEach(() => {
    jest.clearAllMocks();
    alert = jest.spyOn(dialog, 'showDialog').mockImplementation(() => {});
});

test('sends a copy, or saves it in a folder and says so', async () => {
    await render(<BackupScreen />);
    await fireEvent.press(screen.getByText(/^(Enviar la copia|Send the backup)$/));
    await waitFor(() => expect(alert).toHaveBeenCalled());
    // The menu may have been closed without sending: only the user knows.
    expect(setLastBackup).not.toHaveBeenCalled();
    await act(async () => alert.mock.calls[0][2].at(-1).onPress());
    expect(setLastBackup).toHaveBeenCalledWith('2026-12-22T19:10:00.000Z');
    await fireEvent.press(screen.getByText(/^(Guardar en este móvil|Save on this phone)$/));
    expect(saveBackup).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText(/^(Copia guardada|Backup saved)$/)).toBeTruthy());
    expect(screen.queryByText(/^(Volver a lo de antes|Go back)/)).toBeNull();
});

test('restores only after showing what the copy holds and confirming', async () => {
    (pickBackup as jest.Mock).mockResolvedValueOnce(backup);
    await render(<BackupScreen />);
    await fireEvent.press(screen.getByText(/^(Elegir el archivo|Choose the file)$/));
    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(alert.mock.calls[0][1]).toMatch(/(Recetas|Recipes): 2/);
    expect(restoreBackup).not.toHaveBeenCalled();
    await act(async () => alert.mock.calls[0][2].at(-1).onPress());
    await waitFor(() => expect(restoreBackup).toHaveBeenCalledWith({}, backup));
});

test('a file that is not a copy is explained and changes nothing', async () => {
    (pickBackup as jest.Mock).mockRejectedValueOnce(new BackupError('not_backup'));
    await render(<BackupScreen />);
    await fireEvent.press(screen.getByText(/^(Elegir el archivo|Choose the file)$/));
    await waitFor(() => expect(alert.mock.calls[0][1]).toMatch(/no es una copia|not a Pollo y Arroz backup/));
    expect(restoreBackup).not.toHaveBeenCalled();
});

test('what there was before the last restore can be put back', async () => {
    (undoBackup as jest.Mock).mockResolvedValueOnce(backup);
    await render(<BackupScreen />);
    await fireEvent.press(await screen.findByText(/^(Volver a lo de antes|Go back)/));
    await act(async () => alert.mock.calls[0][2].at(-1).onPress());
    await waitFor(() => expect(restoreBackup).toHaveBeenCalledWith({}, backup));
});
