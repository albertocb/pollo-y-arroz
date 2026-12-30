import { router } from 'expo-router';
import { View } from 'react-native';
import { lineProblem, type DraftLine } from '../domain/recipes/draft';
import { t } from '../i18n';
import { useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Divider, ListRow } from './ListRow';
import { draftQuantity } from './recipeLabels';

export type IndexedLine = { line: DraftLine; index: number };

/** The ingredients written so far, or those of one stage. Tapping one opens everything about it. */
export function RecipeLines({ lines }: { lines: readonly IndexedLine[] }) {
    const { colors } = useTheme();
    return lines.map(({ line, index }, n) => {
        const detail = [line.format?.trim(), line.optional ? t('line.optional') : null, line.foodId == null ? t('line.noKcal') : null].filter(Boolean).join(' · ');
        const problem = lineProblem(line) === 'grams' ? t('line.missingGrams') : null;
        return (
            <View key={index}>
                {n > 0 ? <Divider /> : null}
                <ListRow
                    title={line.name}
                    detail={detail || undefined}
                    warning={problem}
                    onPress={() => router.push({ pathname: '/receta-linea', params: { index } })}
                    right={
                        <AppText variant="label" style={{ color: problem ? colors.overText : colors.text, maxWidth: '45%', textAlign: 'right' }}>
                            {draftQuantity(line)}
                        </AppText>
                    }
                />
            </View>
        );
    });
}
