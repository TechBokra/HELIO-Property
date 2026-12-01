import { useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { archiveExpiredListings, getAllProperties } from '../../../services/properties';
import { getAllPropertyRequests } from '../../../services/propertyRequests';
import { useAuth } from '../../auth/AuthContext';
import { useCityStore } from '../../../store/useCityStore';
import { filterRecordsByCityScope } from '../../../utils/cityScope';
import { getEffectivePropertySource, propertyQueryKeys } from '../../../utils/propertyQueryKeys';
import { invalidateAllPropertyQueries } from '../../../utils/queryInvalidation';
import { getOwnerListingState, isOwnerListing, type OwnerListingState } from '../../../utils/ownerListings';
import type { AddPropertyRequest, Property } from '../../../types';

export interface OwnerListingRow {
    property: Property;
    request?: AddPropertyRequest;
    state: OwnerListingState;
}

/** Owner listings (from approved "add your property" requests) joined with their requests. */
export const useOwnerListingsData = () => {
    const { currentUser } = useAuth();
    const adminCityScope = useCityStore((s) => s.adminCityScope);
    const queryClient = useQueryClient();
    const propertySource = getEffectivePropertySource();

    const propertiesQuery = useQuery({
        queryKey: propertyQueryKeys.operationalAll(currentUser, propertySource),
        queryFn: () => getAllProperties(),
    });
    const requestsQuery = useQuery({ queryKey: ['propertyRequests'], queryFn: getAllPropertyRequests });

    // Move listings whose period ended into the archive when staff open this section.
    const archiveRan = useRef(false);
    useEffect(() => {
        if (archiveRan.current) return;
        archiveRan.current = true;
        archiveExpiredListings().then((count) => {
            if (count > 0) invalidateAllPropertyQueries(queryClient);
        });
    }, [queryClient]);

    const requests = useMemo(
        () => (requestsQuery.data ? filterRecordsByCityScope(requestsQuery.data, adminCityScope, currentUser) : []),
        [requestsQuery.data, adminCityScope, currentUser]
    );

    const rows = useMemo<OwnerListingRow[]>(() => {
        if (!propertiesQuery.data) return [];
        const byId = new Map(requests.map((r) => [r.id, r]));
        return filterRecordsByCityScope(propertiesQuery.data, adminCityScope, currentUser)
            .filter(isOwnerListing)
            .map((property) => ({
                property,
                request: property.sourceRequestId ? byId.get(property.sourceRequestId) : undefined,
                state: getOwnerListingState(property),
            }));
    }, [propertiesQuery.data, requests, adminCityScope, currentUser]);

    return {
        rows,
        requests,
        isLoading: propertiesQuery.isLoading || requestsQuery.isLoading,
        isError: propertiesQuery.isError || requestsQuery.isError,
        refetch: () => { propertiesQuery.refetch(); requestsQuery.refetch(); },
    };
};
