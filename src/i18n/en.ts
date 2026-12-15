export const en = {
    'tab.today': 'Today',
    'tab.add': 'Add',
    'tab.batches': 'Batches',
    'tab.progress': 'Progress',
    'tab.profile': 'Profile',
    'today.left': 'You have',
    'today.eaten': 'Eaten',
    'today.target': 'Target',
    'today.protein': 'Protein',
    'today.carbs': 'Carbs',
    'today.fat': 'Fat',
    'placeholder.soon': 'Coming soon',
    'add.subtitle': 'Recent foods, batches, barcode and search.',
    'batches.subtitle': 'Raw ingredients and total cooked weight: each container is worked out for you.',
    'progress.subtitle': 'Trend weight, estimated expenditure and actual rate against the goal.',
    'profile.subtitle': 'Phase, rate, body data, allergens and backup.',
};

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
