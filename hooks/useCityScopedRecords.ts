import { useMemo } from 'react';
import { useAuth } from '../components/auth/AuthContext';
import { useCityStore } from '../store/useCityStore';
import { filterRecordsByCityScope } from '../utils/cityScope';

/**
 * Limits admin records to the open city dashboard and to the cities the signed-in admin may
 * see (super admins: all cities, or the one they opened).
 */
export const useCityScopedRecords = <T extends Record<string, any>>(records: T[] | undefined | null): T[] => {
    const { currentUser } = useAuth();
    const adminCityScope = useCityStore((s) => s.adminCityScope);
    return useMemo(
        () => (records ? filterRecordsByCityScope(records, adminCityScope, currentUser) : []),
        [records, adminCityScope, currentUser]
    );
};
