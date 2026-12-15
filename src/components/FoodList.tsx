import { View } from 'react-native';
import { formatNumber } from '../domain/common/numbers';
import { t } from '../i18n';
import { USER_SOURCE, type Food } from '../repositories/foods';
import { Card } from './Card';
import { Divider, ListRow } from './ListRow';

/** "en crudo · 120 kcal · 22,5 g proteína por 100 g" */
export function foodDetail(food: Food): string {
    const per100 = t('common.kcalPer100', { kcal: formatNumber(food.kcal), protein: formatNumber(food.protein, food.protein % 1 ? 1 : 0) });
    const mine = food.source === USER_SOURCE ? ` · ${t('food.sourceUser')}` : '';
    return `${t(`state.${food.state}`)} · ${per100}${mine}`;
}

export function FoodList({ foods, onPick }: { foods: Food[]; onPick: (food: Food) => void }) {
    if (foods.length === 0) return null;
    return (
        <Card style={{ paddingVertical: 4 }}>
            {foods.map((food, i) => (
                <View key={food.id}>
                    {i > 0 ? <Divider /> : null}
                    <ListRow title={food.name} detail={foodDetail(food)} onPress={() => onPick(food)} />
                </View>
            ))}
        </Card>
    );
}
