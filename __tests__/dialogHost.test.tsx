import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { DialogHost } from '../src/components/DialogHost';
import { showDialog, useDialogs } from '../src/store/dialog';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));

beforeEach(() => useDialogs.setState({ queue: [] }));

const ask = (...args: Parameters<typeof showDialog>) => act(async () => showDialog(...args));

test('shows the question, answers once and closes', async () => {
    const go = jest.fn();
    await render(<DialogHost />);
    await ask('¿Borrar?', 'No se puede deshacer.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Borrar', style: 'destructive', onPress: go },
    ]);
    expect(screen.getByText('No se puede deshacer.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Borrar'));
    expect(go).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('¿Borrar?')).toBeNull();
});

test('only a cancelable one closes without choosing', async () => {
    const dismissed = jest.fn();
    await render(<DialogHost />);
    await ask('Fijo', undefined, [{ text: 'Vale' }]);
    await fireEvent.press(screen.getByTestId('dialog-backdrop', { includeHiddenElements: true }));
    expect(screen.getByText('Fijo')).toBeTruthy();
    await fireEvent.press(screen.getByText('Vale'));
    await ask('Libre', undefined, [{ text: 'Vale' }], { cancelable: true, onDismiss: dismissed });
    await fireEvent.press(screen.getByTestId('dialog-backdrop', { includeHiddenElements: true }));
    expect(dismissed).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Libre')).toBeNull();
});

test('without buttons it offers one to close, and the next one waits its turn', async () => {
    await render(<DialogHost />);
    await ask('Primero', undefined, [{ text: 'Seguir', onPress: () => showDialog('Segundo') }]);
    await fireEvent.press(screen.getByText('Seguir'));
    expect(screen.getByText('Segundo')).toBeTruthy();
    await fireEvent.press(screen.getByText(/^(Aceptar|OK)$/));
    expect(screen.queryByText('Segundo')).toBeNull();
});
