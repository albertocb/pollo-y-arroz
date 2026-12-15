export type Meal = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export const MEALS: Meal[] = ['breakfast', 'lunch', 'snack', 'dinner'];

/** The meal a new entry most likely belongs to, by the hour it is logged (Spanish timetable). */
export function mealForHour(hour: number): Meal {
    if (hour < 12) return 'breakfast';
    if (hour < 17) return 'lunch';
    if (hour < 20) return 'snack';
    return 'dinner';
}
