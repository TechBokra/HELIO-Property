import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { AdminPartner } from '../../types';
import { usePartners } from '../../hooks/usePartners';
import { useSiteContent } from '../../hooks/useSiteContent';
import { useLanguage } from '../shared/LanguageContext';
import { Card, CardContent } from '../ui/Card';

const PartnerCard: React.FC<{ partner: AdminPartner }> = ({ partner }) => {
    const { t, language } = useLanguage();
    const localizedPartner = t.partnerInfo[partner.id];

    const partnerName = language === 'ar' 
        ? (partner.nameAr || localizedPartner?.name || partner.name)
        : (partner.name || localizedPartner?.name || partner.nameAr);

    const partnerDescription = language === 'ar'
        ? (partner.descriptionAr || localizedPartner?.description || partner.description)
        : (partner.description || localizedPartner?.description || partner.descriptionAr);

    if (!partnerName) return null;
    const partnerImage = getResponsiveImageSources(partner.imageUrl);

    return (
        <Link to={`/partners/${partner.id}`} className="block h-full">
            <Card className="transform hover:-translate-y-2 transition-transform duration-300 group h-full flex flex-col overflow-hidden p-0 card-glow">
                <img
                    src={partnerImage.src}
                    srcSet={partnerImage.srcSet || undefined}
                    sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 22vw"
                    alt={partnerName}
                    className="w-full h-48 object-cover"
                    loading="lazy"
                    decoding="async"
                />
                <CardContent className="p-6 flex flex-col flex-grow">
                    <h3 className="text-xl font-bold text-amber-500 mb-2 group-hover:text-amber-400 transition-colors">
                        {partnerName}
                    </h3>
                    <p className="text-gray-600 text-sm flex-grow line-clamp-3">
                        {partnerDescription}
                    </p>
                </CardContent>
            </Card>
        </Link>
    );
};

import { siteContentData as fallbackData } from '../../data/content';
import { ArrowPathIcon } from '../ui/Icons';
import { getResponsiveImageSources } from '../../utils/imageUtils';
import { useCityStore } from '../../store/useCityStore';
import { partnerServesCity } from '../../utils/cityHome';

const Partners: React.FC = () => {
    const { language } = useLanguage();
    const { 
        data: partners = [], 
        isLoading: isLoadingPartners, 
        isError: isPartnersError, 
        refetch: refetchPartners 
    } = usePartners();
    const { data: siteContent } = useSiteContent();
    const portalMode = useCityStore((s) => s.portalMode);
    const activeCity = useCityStore((s) => s.getActiveCity());
    const cityId = portalMode === 'city' ? activeCity?.id : undefined;

    const content = useMemo(() => {
        const base = siteContent?.partners?.[language] || fallbackData.partners[language];
        if (!cityId || !activeCity) return base;
        // City portal: say which city these partners serve.
        return {
            ...base,
            description: language === 'ar'
                ? `مطورين وشركات تشطيب ومكاتب عقارية ومصممين معتمدين بيخدموا ${activeCity.name.ar}.`
                : `Approved developers, finishing companies, agencies and designers serving ${activeCity.name.en}.`,
        };
    }, [siteContent, language, cityId, activeCity]);

    const categorizedPartners = useMemo(() => {
        if (!partners || !content) return { majorDevelopers: [], cityDevelopers: [], sections: [] };

        // In a city portal only partners serving that city appear (each city has its own Only Helio account).
        const activePartners = (partners || []).filter((p) => p.status === 'active' && (!cityId || partnerServesCity(p, cityId)));

        const majorDevelopers = activePartners.filter((p) => p.type === 'developer' && p.displayType === 'mega_project');
        const cityDevelopers = activePartners.filter((p) => p.type === 'developer' && p.displayType !== 'mega_project');
        const otherPartners = activePartners.filter(
            (p) => p.type !== 'developer' && p.type !== 'admin' && p.id !== 'individual-listings',
        );

        const sections = [
            { title: content.finishing_companies_title, partners: otherPartners.filter((p) => p.type === 'finishing') },
            { title: content.agencies_title, partners: otherPartners.filter((p) => p.type === 'agency') },
        ].filter((section) => section.partners.length > 0);

        return { majorDevelopers, cityDevelopers, sections };
    }, [partners, content, cityId]);

    if (isLoadingPartners) {
        return <div className="py-20 bg-gray-50 animate-pulse h-[500px]"></div>;
    }

    if (isPartnersError) {
        return (
            <div className="py-16 bg-gray-50 text-center">
                <div className="container mx-auto px-6 max-w-lg">
                    <p className="text-gray-700 font-medium mb-4">
                        {language === 'ar' ? 'تعذر تحميل قائمة الشركاء حالياً.' : 'Failed to load partners list.'}
                    </p>
                    <button
                        onClick={() => refetchPartners()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors font-medium text-sm"
                    >
                        <ArrowPathIcon className="w-4 h-4" />
                        {language === 'ar' ? 'إعادة المحاولة' : 'Retry'}
                    </button>
                </div>
            </div>
        );
    }

    const hasAnyPartners = categorizedPartners.majorDevelopers.length > 0 || 
        categorizedPartners.cityDevelopers.length > 0 || 
        categorizedPartners.sections.length > 0;

    return (
        <div className="py-20 bg-gray-50 subtle-bg">
            <div className="container mx-auto px-6">
                <div className="text-center">
                    <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">{content.title}</h2>
                    <p className="max-w-3xl mx-auto text-lg text-gray-500 mb-12">
                        {content.description}
                    </p>
                </div>

                {!hasAnyPartners && (
                    <div className="text-center py-12 bg-white rounded-xl border border-gray-200 max-w-2xl mx-auto text-gray-500">
                        {language === 'ar' ? 'جاري تجهيز وتحديث قائمة الشركاء المعتمدين.' : 'Partner directory is currently being updated.'}
                    </div>
                )}

                {categorizedPartners.majorDevelopers.length > 0 && (
                    <div className="mb-16">
                        <div className="border-b-2 border-amber-500/20 pb-4 mb-12">
                            <h3 className="text-2xl md:text-3xl font-bold text-center text-gray-800">
                                {content.mega_projects_title}
                            </h3>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
                            {categorizedPartners.majorDevelopers.map((partner) => (
                                <PartnerCard key={partner.id} partner={partner} />
                            ))}
                        </div>
                    </div>
                )}

                {categorizedPartners.cityDevelopers.length > 0 && (
                    <div className="mb-16">
                        <div className="border-b-2 border-amber-500/20 pb-4 mb-12">
                            <h3 className="text-2xl md:text-3xl font-bold text-center text-gray-800">
                                {content.developers_title}
                            </h3>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
                            {categorizedPartners.cityDevelopers.map((partner) => (
                                <PartnerCard key={partner.id} partner={partner} />
                            ))}
                        </div>
                    </div>
                )}

                {categorizedPartners.sections.map((section) => (
                    <div key={section.title} className="mb-16">
                        <div className="border-b-2 border-amber-500/20 pb-4 mb-12">
                            <h3 className="text-2xl md:text-3xl font-bold text-center text-gray-800">
                                {section.title}
                            </h3>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
                            {section.partners.map((partner) => (
                                <PartnerCard key={partner.id} partner={partner} />
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Partners;