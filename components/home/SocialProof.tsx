
import React, { useMemo } from 'react';
import { useLanguage } from '../shared/LanguageContext';
import { useSiteContent } from '../../hooks/useSiteContent';
import { useCityStore } from '../../store/useCityStore';
import { useProperties } from '../../hooks/useProperties';
import { usePartners } from '../../hooks/usePartners';
import { computeCityLiveStats } from '../../utils/cityHome';

import { siteContentData as fallbackData } from '../../data/content';

const SocialProof: React.FC = () => {
    const { language } = useLanguage();
    const { data: siteContent, isLoading } = useSiteContent();

    const portalMode = useCityStore((s) => s.portalMode);
    const activeCityId = useCityStore((s) => s.activeCityId);
    const isCityPortal = portalMode === 'city';
    const { data: cityProperties } = useProperties();
    const { data: partners } = usePartners();

    // City portal: real numbers for this city instead of the platform-wide marketing figures.
    const cityStats = useMemo(() => {
        if (!isCityPortal || !cityProperties) return null;
        const s = computeCityLiveStats(cityProperties, partners || [], activeCityId);
        const fmt = (n: number) => n.toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US');
        const out = [
            { value: fmt(s.listings), name: { ar: 'عقار معروض الآن', en: 'Listings now' } },
            { value: fmt(s.forSale), name: { ar: 'للبيع', en: 'For sale' } },
            { value: fmt(s.forRent), name: { ar: 'للإيجار', en: 'For rent' } },
            s.avgSalePricePerSqm
                ? { value: fmt(s.avgSalePricePerSqm), name: { ar: 'متوسط سعر المتر (ج.م)', en: 'Avg. price per m² (EGP)' } }
                : { value: fmt(s.partners), name: { ar: 'شريك يخدم المدينة', en: 'Partners serving the city' } },
        ];
        return out;
    }, [isCityPortal, cityProperties, partners, activeCityId, language]);

    const stats = cityStats || siteContent?.socialProof?.stats || fallbackData.socialProof.stats;

    if (isLoading && !stats) {
        return (
            <section className="bg-gray-50 py-20 animate-pulse">
                <div className="container mx-auto px-6">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                        {Array.from({ length: 4 }).map((_, index) => (
                            <div key={index}>
                                <div className="h-12 w-24 bg-gray-200 rounded mx-auto mb-2"></div>
                                <div className="h-6 w-32 bg-gray-200 rounded mx-auto"></div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        );
    }
    
    if (!stats || stats.length === 0) {
        return null;
    }

    return (
        <section className="bg-gray-50 py-20">
            <div className="container mx-auto px-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                    {stats.map((stat: any, index: number) => (
                        <div key={index}>
                            <p className="text-4xl md:text-5xl font-bold text-amber-500">{stat.value}</p>
                            <p className="mt-2 text-lg text-gray-600">{stat.name[language]}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default SocialProof;
