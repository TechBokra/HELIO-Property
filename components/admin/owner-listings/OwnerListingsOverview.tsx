import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../shared/LanguageContext';
import { Card, CardContent } from '../../ui/Card';
import { Button } from '../../ui/Button';
import ErrorState from '../../shared/ErrorState';
import { BuildingIcon, CalendarIcon, CheckCircleIcon, ClockIcon, InboxIcon, ChartBarIcon } from '../../ui/Icons';
import { useOwnerListingsData, type OwnerListingRow } from './useOwnerListingsData';
import ListingPeriodModal from './ListingPeriodModal';
import { daysLeft, getOwnerRequestBucket, EXPIRING_SOON_DAYS } from '../../../utils/ownerListings';
import { cairoToday, toDateInput } from '../../../utils/listingPeriod';
import type { Property } from '../../../types';

const Tile: React.FC<{ title: string; value: string | number; hint?: string; icon: React.FC<{ className?: string }>; to: string; tone?: string }> = ({
    title, value, hint, icon: Icon, to, tone = 'bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400',
}) => (
    <Link to={to} className="block">
        <Card className="hover:shadow-lg hover:border-amber-500/50 transition-all p-0 h-full">
            <CardContent className="p-5">
                <div className="flex justify-between items-start gap-3">
                    <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
                        <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{value}</p>
                        {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
                    </div>
                    <div className={`p-3 rounded-full ${tone}`}><Icon className="w-6 h-6" /></div>
                </div>
            </CardContent>
        </Card>
    </Link>
);

const Bar: React.FC<{ label: string; value: number; total: number }> = ({ label, value, total }) => (
    <div>
        <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-700 dark:text-gray-300">{label}</span>
            <span className="font-semibold text-gray-900 dark:text-white">{value}</span>
        </div>
        <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
            <div className="h-full bg-amber-500 rounded-full" style={{ width: `${total ? Math.round((value / total) * 100) : 0}%` }} />
        </div>
    </div>
);

const OwnerListingsOverview: React.FC = () => {
    const { language } = useLanguage();
    const ar = language === 'ar';
    const { rows, requests, isLoading, isError, refetch } = useOwnerListingsData();
    const [extendTarget, setExtendTarget] = useState<Property | null>(null);
    const today = cairoToday();

    const stats = useMemo(() => {
        const count = (pred: (r: OwnerListingRow) => boolean) => rows.filter(pred).length;
        const buckets = requests.map(getOwnerRequestBucket);
        const approved = buckets.filter((b) => b === 'approved').length;
        const rejected = buckets.filter((b) => b === 'rejected').length;
        const pending = requests.filter((r) => getOwnerRequestBucket(r) === 'pending');
        const waitDays = pending.map((r) => Math.max(0, Math.round((Date.now() - new Date(r.createdAt).getTime()) / 86400000)));
        const visible = rows.filter((r) => r.state === 'live' || r.state === 'expiring');
        return {
            pending: pending.length,
            oldestWait: waitDays.length ? Math.max(...waitDays) : 0,
            live: visible.length,
            expiring: count((r) => r.state === 'expiring'),
            scheduled: count((r) => r.state === 'scheduled'),
            archived: count((r) => r.state === 'ended' || r.state === 'archived'),
            drafts: count((r) => r.state === 'draft'),
            sold: count((r) => r.state === 'sold'),
            acceptance: approved + rejected ? Math.round((approved / (approved + rejected)) * 100) : null,
            approved,
            rejected,
            forSale: visible.filter((r) => r.property.status?.en === 'For Sale').length,
            forRent: visible.filter((r) => r.property.status?.en === 'For Rent').length,
            commission: requests.filter((r) => r.cooperationType === 'commission').length,
            paid: requests.filter((r) => r.cooperationType === 'paid_listing').length,
            visibleTotal: visible.length,
        };
    }, [rows, requests]);

    const expiringSoon = useMemo(
        () => rows
            .filter((r) => r.state === 'expiring')
            .sort((a, b) => (daysLeft(a.property, today) ?? 0) - (daysLeft(b.property, today) ?? 0))
            .slice(0, 6),
        [rows, today]
    );
    const recentlyEnded = useMemo(
        () => rows
            .filter((r) => r.state === 'ended')
            .sort((a, b) => String(b.property.archivedAt || b.property.listingEndDate).localeCompare(String(a.property.archivedAt || a.property.listingEndDate)))
            .slice(0, 5),
        [rows]
    );
    const waitingRequests = useMemo(
        () => requests
            .filter((r) => getOwnerRequestBucket(r) === 'pending')
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
            .slice(0, 6),
        [requests]
    );

    if (isError) return <ErrorState onRetry={refetch} />;
    if (isLoading) {
        return (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-28 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse" />)}
            </div>
        );
    }

    const title = (p: Property) => p.title?.[language] || p.title?.ar || '';

    return (
        <div className="space-y-8">
            <ListingPeriodModal property={extendTarget} action="extend" onClose={() => setExtendTarget(null)} />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Tile
                    title={ar ? 'طلبات تنتظر المراجعة' : 'Requests to review'}
                    value={stats.pending}
                    hint={stats.pending ? (ar ? `أقدمها من ${stats.oldestWait} يوم` : `oldest: ${stats.oldestWait} days`) : undefined}
                    icon={InboxIcon}
                    to="/admin/owner-listings/requests?status=pending"
                />
                <Tile title={ar ? 'معروضة الآن' : 'Live now'} value={stats.live} icon={BuildingIcon} to="/admin/owner-listings/listings?state=live"
                    tone="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300" />
                <Tile
                    title={ar ? `تنتهي خلال ${EXPIRING_SOON_DAYS} أيام` : `Ending in ${EXPIRING_SOON_DAYS} days`}
                    value={stats.expiring}
                    icon={ClockIcon}
                    to="/admin/owner-listings/listings?state=expiring"
                    tone="bg-orange-100 text-orange-600 dark:bg-orange-900/40 dark:text-orange-300"
                />
                <Tile title={ar ? 'مجدولة' : 'Scheduled'} value={stats.scheduled} icon={CalendarIcon} to="/admin/owner-listings/listings?state=scheduled"
                    tone="bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300" />
                <Tile title={ar ? 'مؤرشفة' : 'Archived'} value={stats.archived} icon={ArchiveFallbackIcon} to="/admin/owner-listings/listings?state=archived"
                    tone="bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300" />
                <Tile title={ar ? 'مسودات' : 'Drafts'} value={stats.drafts} icon={ClockIcon} to="/admin/owner-listings/listings?state=draft" />
                <Tile title={ar ? 'تم البيع / التأجير' : 'Sold / rented'} value={stats.sold} icon={CheckCircleIcon} to="/admin/owner-listings/listings?state=sold"
                    tone="bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300" />
                <Tile
                    title={ar ? 'نسبة القبول' : 'Acceptance rate'}
                    value={stats.acceptance === null ? '—' : `${stats.acceptance}%`}
                    hint={ar ? `${stats.approved} مقبول · ${stats.rejected} مرفوض` : `${stats.approved} approved · ${stats.rejected} rejected`}
                    icon={ChartBarIcon}
                    to="/admin/owner-listings/requests"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                    <CardContent className="p-5 space-y-3">
                        <div className="flex justify-between items-center">
                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">{ar ? 'تنتهي قريباً' : 'Ending soon'}</h2>
                            <Link to="/admin/owner-listings/listings?state=expiring" className="text-sm text-amber-600 hover:underline">{ar ? 'الكل' : 'All'}</Link>
                        </div>
                        {expiringSoon.length === 0 && <p className="text-sm text-gray-500">{ar ? 'مفيش عقارات مدتها بتخلص الأسبوع ده.' : 'Nothing ends this week.'}</p>}
                        {expiringSoon.map(({ property, request }) => {
                            const left = daysLeft(property, today) ?? 0;
                            return (
                                <div key={property.id} className="flex items-center gap-3 py-2 border-b last:border-0 border-gray-100 dark:border-gray-800">
                                    <img src={property.imageUrl} alt="" className="w-12 h-12 rounded object-cover" loading="lazy" />
                                    <div className="flex-1 min-w-0">
                                        <p className="font-semibold text-sm truncate text-gray-900 dark:text-white">{title(property)}</p>
                                        <p className="text-xs text-gray-500 truncate">{request?.customerName || '—'} · <span dir="ltr">{toDateInput(property.listingEndDate)}</span></p>
                                    </div>
                                    <span className="text-xs font-bold text-orange-600 whitespace-nowrap">
                                        {left === 0 ? (ar ? 'النهارده' : 'today') : ar ? `${left} يوم` : `${left}d`}
                                    </span>
                                    <Button size="sm" variant="outline" onClick={() => setExtendTarget(property)}>{ar ? 'تمديد' : 'Extend'}</Button>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>

                <Card>
                    <CardContent className="p-5 space-y-3">
                        <div className="flex justify-between items-center">
                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">{ar ? 'طلبات مستنية رد' : 'Requests waiting'}</h2>
                            <Link to="/admin/owner-listings/requests?status=pending" className="text-sm text-amber-600 hover:underline">{ar ? 'الكل' : 'All'}</Link>
                        </div>
                        {waitingRequests.length === 0 && <p className="text-sm text-gray-500">{ar ? 'مفيش طلبات مستنية.' : 'No pending requests.'}</p>}
                        {waitingRequests.map((r) => {
                            const pd = (r.propertyDetails || {}) as any;
                            const days = Math.max(0, Math.round((Date.now() - new Date(r.createdAt).getTime()) / 86400000));
                            return (
                                <Link
                                    key={r.id}
                                    to={`/admin/properties/listing-requests/${r.id}`}
                                    className="flex items-center gap-3 py-2 border-b last:border-0 border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 rounded"
                                >
                                    <div className="flex-1 min-w-0">
                                        <p className="font-semibold text-sm truncate text-gray-900 dark:text-white">{pd.title?.[language] || pd.title?.ar || pd.propertyType?.[language] || (ar ? 'عقار' : 'Property')}</p>
                                        <p className="text-xs text-gray-500 truncate">{r.customerName} · <span dir="ltr">{r.customerPhone}</span></p>
                                    </div>
                                    <span className={`text-xs font-bold whitespace-nowrap ${days >= 3 ? 'text-red-600' : 'text-gray-500'}`}>
                                        {days === 0 ? (ar ? 'النهارده' : 'today') : ar ? `من ${days} يوم` : `${days}d ago`}
                                    </span>
                                </Link>
                            );
                        })}
                    </CardContent>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card>
                    <CardContent className="p-5 space-y-4">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white">{ar ? 'المعروض الآن حسب الغرض' : 'Live by purpose'}</h2>
                        <Bar label={ar ? 'للبيع' : 'For sale'} value={stats.forSale} total={stats.visibleTotal} />
                        <Bar label={ar ? 'للإيجار' : 'For rent'} value={stats.forRent} total={stats.visibleTotal} />
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-5 space-y-4">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white">{ar ? 'الطلبات حسب طريقة العرض' : 'Requests by cooperation'}</h2>
                        <Bar label={ar ? 'عمولة' : 'Commission'} value={stats.commission} total={requests.length} />
                        <Bar label={ar ? 'عرض مدفوع' : 'Paid listing'} value={stats.paid} total={requests.length} />
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-5 space-y-3">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white">{ar ? 'انتهت مدتها مؤخراً' : 'Recently ended'}</h2>
                        {recentlyEnded.length === 0 && <p className="text-sm text-gray-500">{ar ? 'مفيش.' : 'None.'}</p>}
                        {recentlyEnded.map(({ property }) => (
                            <Link key={property.id} to={`/admin/owner-listings/listings?state=archived&highlight=${property.id}`} className="block text-sm truncate text-gray-700 dark:text-gray-300 hover:text-amber-600">
                                {title(property)} <span className="text-xs text-gray-400" dir="ltr">({toDateInput(property.listingEndDate)})</span>
                            </Link>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

const ArchiveFallbackIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m20.25 7.5-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0-3-3m3 3 3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125Z" />
    </svg>
);

export default OwnerListingsOverview;
