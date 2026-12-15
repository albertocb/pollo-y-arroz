import { fireEvent, render, screen } from '@testing-library/react-native';
import { Chips } from '../src/components/Chips';

test('marks the selected option and reports a new choice', async () => {
    const onChange = jest.fn();
    await render(
        <Chips
            options={[
                { value: 'bulk', label: 'Volumen' },
                { value: 'cut', label: 'Definición' },
            ]}
            value="bulk"
            onChange={onChange}
        />,
    );
    expect(screen.getByRole('radio', { name: 'Volumen' }).props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByText('Definición'));
    expect(onChange).toHaveBeenCalledWith('cut');
});
