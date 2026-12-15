import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useReducer } from 'react';
import type { Db } from '../repositories/types';
import { db } from './client';

/**
 * Runs a synchronous repository read on every render, and renders again
 * whenever any table changes, so each screen always shows current data. The
 * data is small and local, so reading it again is cheap.
 */
export function useDbQuery<T>(read: (db: Db) => T): T {
    // The read must run on every render: the compiler must not cache it.
    'use no memo';
    const [, refresh] = useReducer((n: number) => n + 1, 0);
    useEffect(() => {
        const subscription = addDatabaseChangeListener(() => refresh());
        return () => subscription.remove();
    }, []);
    return read(db);
}
