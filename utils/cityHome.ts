import type { Partner, Property } from '../types';

/** A partner serves a city when its allowed cities include it (or all cities). */
export const partnerServesCity = (partner: Pick<Partner, 'allowedCities'> & Record<string, any>, cityId: string): boolean => {
    const cities: string[] = Array.isArray(partner.allowedCities) ? partner.allowedCities : [];
    return cities.includes('*') || cities.includes(cityId);
};

const PUBLIC_PARTNER_TYPES = new Set(['developer', 'finishing', 'agency']);

export interface CityLiveStats {
    listings: number;
    forSale: number;
    forRent: number;
    partners: number;
    avgSalePricePerSqm: number | null;
}

/** Live figures for a city portal, computed from its public listings and the partners serving it. */
export const computeCityLiveStats = (properties: Property[], partners: Partner[], cityId: string): CityLiveStats => {
    const listings = properties.filter((p) => (p as any).cityId === cityId || !(p as any).cityId);
    const forSale = listings.filter((p) => p.status?.en === 'For Sale');
    const perSqm = forSale
        .map((p) => (p.priceNumeric && p.area ? p.priceNumeric / p.area : 0))
        .filter((v) => v > 0);
    return {
        listings: listings.length,
        forSale: forSale.length,
        forRent: listings.filter((p) => p.status?.en === 'For Rent').length,
        partners: partners.filter(
            (p) => p.status === 'active' && PUBLIC_PARTNER_TYPES.has(String(p.type)) && partnerServesCity(p, cityId)
        ).length,
        avgSalePricePerSqm: perSqm.length ? Math.round(perSqm.reduce((a, b) => a + b, 0) / perSqm.length) : null,
    };
};
