import { View } from 'react-native';
import { useDbQuery } from '../db/useDbQuery';
import { formatNumber } from '../domain/common/numbers';
import { labelValue } from '../domain/nutrition/liquid';
import { t } from '../i18n';
import { checkEach } from '../repositories/allergens';
import { USER_SOURCE, type Food } from '../repositories/foods';
import { OFF_SOURCE } from '../sources/openFoodFacts';
import { alertLabel } from './allergenLabels';
import { Card } from './Card';
import { Divider, ListRow } from './ListRow';

/** "en crudo · 120 kcal · 22,5 g proteína por 100 g" */
export function foodDetail(food: Food): string {
    const protein = food.density ? labelValue(food.protein, food.density) : food.protein;
    const per100 = t(food.density ? 'common.kcalPer100ml' : 'common.kcalPer100', { kcal: formatNumber(food.kcal * (food.density ?? 1)), protein: formatNumber(protein, protein % 1 ? 1 : 0) });
    let origin = '';
    if (food.source === OFF_SOURCE) origin = ` · ${OFF_SOURCE}`;
    else if (food.source === USER_SOURCE) origin = ` · ${t('food.sourceUser')}`;
    const brand = food.brand ? `${food.brand} · ` : '';
    return `${brand}${t(`state.${food.state}`)} · ${per100}${origin}`;
}

export function FoodList({ foods, onPick }: { foods: Food[]; onPick: (food: Food) => void }) {
    const allergens = useDbQuery((d) => checkEach(d, foods.map((f) => f.id)));
    if (foods.length === 0) return null;
    return (
        <Card style={{ paddingVertical: 4 }}>
            {foods.map((food, i) => (
                <View key={food.id}>
                    {i > 0 ? <Divider /> : null}
                    <ListRow title={food.name} detail={foodDetail(food)} warning={alertLabel(allergens.get(food.id))} onPress={() => onPick(food)} />
                </View>
            ))}
        </Card>
    );
}
