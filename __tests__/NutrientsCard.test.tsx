import { render, screen } from '@testing-library/react-native';
import { NutrientsCard } from '../src/components/NutrientsCard';

test('rounds kcal to 10 and grams to 1', async () => {
    await render(<NutrientsCard title="Por tupper" n={{ kcal: 642.4, protein: 53.6, carbs: 73.2, fat: 12.4, fiber: 1, fiberPartial: false }} />);
    expect(screen.getByText('640 kcal')).toBeTruthy();
    expect(screen.getByText(/54 g/)).toBeTruthy();
});
