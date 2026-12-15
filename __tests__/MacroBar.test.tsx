import { render, screen } from '@testing-library/react-native';
import { MacroBar } from '../src/components/MacroBar';

test('shows eaten and target grams, rounded', async () => {
    await render(<MacroBar label="Proteína" eaten={92.4} target={160} color="#B8C48C" track="#E6EAD3" />);
    expect(screen.getByText('Proteína')).toBeTruthy();
    expect(screen.getByText('92 / 160 g')).toBeTruthy();
});
