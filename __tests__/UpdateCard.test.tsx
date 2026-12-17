import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { UpdateCard } from '../src/components/UpdateCard';

const release = {
    version: '0.4.0',
    notes: '### Novedades\n\n- Aviso de versiones nuevas.',
    downloadUrl: 'https://github.com/albertocb/pollo-y-arroz/releases/download/v0.4.0/polloyarroz-0.4.0.apk',
    pageUrl: 'https://github.com/albertocb/pollo-y-arroz/releases/tag/v0.4.0',
};

test('opens the APK in the browser and can be put off', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const dismiss = jest.fn();
    await render(<UpdateCard release={release} onDismiss={dismiss} />);
    expect(screen.getByText(/0\.4\.0/)).toBeTruthy();
    expect(screen.getByText(/Aviso de versiones nuevas/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /Descargar|Download/ }));
    expect(open).toHaveBeenCalledWith(release.downloadUrl);
    await fireEvent.press(screen.getByRole('button', { name: /Ahora no|Not now/ }));
    expect(dismiss).toHaveBeenCalled();
});
