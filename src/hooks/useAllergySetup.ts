import { router } from 'expo-router';
import { useEffect } from 'react';
import { db } from '../db/client';
import { getUserAllergies } from '../repositories/allergens';

/**
 * Opens the allergy question when the app starts and it was never answered:
 * the first step for a new user, and once for whoever updates. Leaving it
 * without an answer lets the app be used; it comes back the next time.
 */
export function useAllergySetup(): void {
    useEffect(() => {
        if (!getUserAllergies(db).declared) router.push({ pathname: '/alergias', params: { setup: '1' } });
    }, []);
}
