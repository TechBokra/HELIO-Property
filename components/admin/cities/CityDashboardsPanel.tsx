import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../shared/LanguageContext';
import { useAuth } from '../../auth/AuthContext';
import { useCityStore } from '../../../store/useCityStore';
import { Permission, RequestType } from '../../../types';
import type { Project, Property, Request } from '../../../types';
import {
    getAccessibleCitiesForUser,
    getRecordCityId,
    isGlobalCityAdmin,
    resolveAdminDefaultScope,
} from '../../../utils/cityScope';
import { isPropertyPubliclyVisible } from '../../../utils/propertyUtils';
import { cairoToday, toDateInput, addDays } from '../../../utils/listingPeriod';

interface CityDashboardsPanelProps {
    properties?: Property[];
    projects?: Project[];
    requests?: Request[];
}

const PENDING_STATUSES = new Set(['new', 'pending', 'reviewed', 'contacted']);

/**
 * One card per city the admin may see. Opening a city scopes the whole dashboard to it
 * (sidebar pages, lists and counters); global admins can go back to "all cities".
 */
const CityDashboardsPanel: React.FC<CityDashboardsPanelProps> = ({ properties = [], projects = [], requests = [] }) => {
    const { language } = useLanguage();
    const ar = language === 'ar';
    const { currentUser, hasPermission } = useAuth();
    const cities = useCityStore((s) => s.cities);
    const adminCityScope = useCityStore((s) => s.adminCityScope);
    const setAdminCityScope = useCityStore((s) => s.setAdminCityScope);
    const switchToCity = useCityStore((s) => s.switchToCity);

    const isGlobal = isGlobalCityAdmin(currentUser);
    const accessible = getAccessibleCitiesForUser(cities.filter((c) => c.isActive !== false), currentUser);
    const scope = resolveAdminDefaultScope(currentUser, adminCityScope);
    const scopedCity = accessible.find((c) => c.id === scope);
    const today = cairoToday();
    const soon = addDays(today, 7);

    const statsFor = (cityId: string) => {
        const cityProps = properties.filter((p) => getRecordCityId(p) === cityId);
        const cityReqs = requests.filter((r) => getRecordCityId(r) === cityId);
        return {
            live: cityProps.filter((p) => isPropertyPubliclyVisible(p)).length,
            total: cityProps.length,
            ending: cityProps.filter((p) => {
                const end = toDateInput(p.listingEndDate);
                return p.listingStatus === 'active' && end && end >= today && end <= soon;
            }).length,
            projects: projects.filter((p) => getRecordCityId(p) === cityId).length,
            openRequests: cityReqs.filter((r) => PENDING_STATUSES.has(String(r.status))).length,
            ownerRequests: cityReqs.filter(
                (r) => r.type === RequestType.PROPERTY_LISTING_REQUEST && PENDING_STATUSES.has(String(r.status))
            ).length,
        };
    };

    if (accessible.length === 0) return null;

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">
                        {scopedCity
                            ? (ar ? `لوحة تحكم ${scopedCity.name.ar}` : `${scopedCity.name.en} dashboard`)
                            : (ar ? 'لوحات المدن' : 'City dashboards')}
                    </h2>
                    <p className="text-xs text-gray-500">
                        {scopedCity
                            ? (ar ? 'كل الصفحات والأرقام في لوحة التحكم دلوقتي خاصة بالمدينة دي بس.' : 'Every page and figure in the dashboard is now limited to this city.')
                            : (ar ? 'كل مدينة ليها لوحة مستقلة. افتح مدينة عشان تشتغل على بياناتها بس.' : 'Each city has its own dashboard. Open one to work on its data only.')}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {scopedCity && isGlobal && (
                        <button
                            type="button"
                            onClick={() => setAdminCityScope('all')}
                            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200"
                        >
                            {ar ? 'كل المدن' : 'All cities'}
                        </button>
                    )}
                    {hasPermission(Permission.MANAGE_CITIES) && (
                        <Link to="/admin/cities" className="text-xs font-bold text-amber-600 hover:text-amber-700">
                            {ar ? 'إدارة المدن' : 'Manage cities'}
                        </Link>
                    )}
                </div>
            </div>

            <div className={`grid gap-4 ${accessible.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'}`}>
                {accessible.map((city) => {
                    const s = statsFor(city.id);
                    const isActive = scope === city.id;
                    const metrics: [string, number, string][] = [
                        [ar ? 'معروض الآن' : 'Live', s.live, '/admin/properties/list'],
                        [ar ? 'طلبات مفتوحة' : 'Open requests', s.openRequests, '/admin/requests'],
                        [ar ? 'طلبات ملاك' : 'Owner requests', s.ownerRequests, '/admin/owner-listings/requests?status=pending'],
                        [ar ? 'تنتهي خلال أسبوع' : 'Ending this week', s.ending, '/admin/owner-listings/listings?state=expiring'],
                        [ar ? 'كل العقارات' : 'All listings', s.total, '/admin/properties/list'],
                        [ar ? 'المشاريع' : 'Projects', s.projects, '/admin/projects'],
                    ];
                    return (
                        <div
                            key={city.id}
                            className={`rounded-xl border bg-white p-4 flex flex-col gap-3 transition-all ${
                                isActive ? 'border-amber-500 ring-2 ring-amber-500/20 shadow-sm' : 'border-gray-200 hover:border-amber-300'
                            }`}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-3 min-w-0">
                                    {city.heroImageUrl && (
                                        <img src={city.heroImageUrl} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" loading="lazy" />
                                    )}
                                    <div className="min-w-0">
                                        <div className="font-extrabold text-gray-900 truncate">{city.name[language]}</div>
                                        <div className="text-[11px] font-mono text-gray-400 truncate" dir="ltr">{city.subdomain}</div>
                                    </div>
                                </div>
                                {isActive && (
                                    <span className="px-2 py-0.5 rounded bg-amber-500 text-gray-950 text-[10px] font-extrabold whitespace-nowrap">
                                        {ar ? 'اللوحة المفتوحة' : 'Open'}
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-center">
                                {metrics.map(([label, value, href]) => (
                                    <Link
                                        key={label}
                                        to={href}
                                        onClick={() => setAdminCityScope(city.id)}
                                        className="rounded-lg bg-gray-50 hover:bg-amber-50 p-2 transition-colors"
                                    >
                                        <span className="block text-[10px] text-gray-500">{label}</span>
                                        <span className={`block text-base font-extrabold tabular-nums ${value > 0 && (label.includes('ملاك') || label.includes('Owner') || label.includes('أسبوع') || label.includes('week')) ? 'text-amber-600' : 'text-gray-900'}`}>
                                            {value}
                                        </span>
                                    </Link>
                                ))}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                                {isActive ? (
                                    <span className="text-xs font-semibold text-amber-700">
                                        {isGlobal || accessible.length > 1
                                            ? (ar ? 'انت شغال على المدينة دي' : 'Working on this city')
                                            : (ar ? 'مدينتك' : 'Your city')}
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setAdminCityScope(city.id)}
                                        className="text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-500 text-gray-950 hover:bg-amber-600"
                                    >
                                        {ar ? `افتح لوحة ${city.name.ar}` : `Open ${city.name.en}`}
                                    </button>
                                )}
                                <Link
                                    to={`/?city=${city.slug}`}
                                    onClick={() => switchToCity(city.slug)}
                                    className="text-[11px] font-semibold text-gray-500 hover:text-amber-600"
                                >
                                    {ar ? 'معاينة موقع المدينة ↗' : 'Preview site ↗'}
                                </Link>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default CityDashboardsPanel;
