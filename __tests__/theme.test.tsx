import { act, renderHook } from '@testing-library/react-native';
import { useAppearance } from '../src/store/appearance';
import { useTheme } from '../src/theme/theme';

// A phone in dark mode.
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'dark' }));

test('uses the app’s light theme by default, even on a phone in dark mode', async () => {
    const { result } = await renderHook(() => useTheme());
    expect(useAppearance.getState().mode).toBe('light');
    expect(result.current.dark).toBe(false);
});

test('follows the choice made in Profile', async () => {
    const { result } = await renderHook(() => useTheme());
    await act(() => useAppearance.getState().setMode('dark'));
    expect(result.current.dark).toBe(true);
    await act(() => useAppearance.getState().setMode('system'));
    expect(result.current.dark).toBe(true);
    await act(() => useAppearance.getState().setMode('light'));
    expect(result.current.dark).toBe(false);
});
