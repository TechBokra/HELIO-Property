import type { Partner } from '../types';

/**
 * Each city has an official Only Helio account (`<cityId>@onlyhelio.com`, agency profile)
 * that publishes owner listings and platform-managed properties for that city.
 */
export const cityAccountEmail = (cityId: string) => `${cityId}@onlyhelio.com`;

export const findCityAccount = (partners: Partner[], cityId?: string | null): Partner | undefined => {
    if (!cityId) return undefined;
    const email = cityAccountEmail(cityId);
    return partners.find((p) => p.email?.toLowerCase() === email && p.status === 'active');
};
