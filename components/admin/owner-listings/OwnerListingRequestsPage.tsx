import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../shared/LanguageContext';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/Table';
import { Card, CardContent } from '../../ui/Card';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import Pagination from '../../shared/Pagination';
import { ResponsiveList } from '../../shared/ResponsiveList';
import TableSkeleton from '../../shared/TableSkeleton';
import ErrorState from '../../shared/ErrorState';
import { useOwnerListingsData } from './useOwnerListingsData';
import { getOwnerRequestBucket, REQUEST_STATUS_LABELS, whatsappLink, type OwnerRequestBucket, paymentStatusLabel } from '../../../utils/ownerListings';
import { cairoToday, toDateInput } from '../../../utils/listingPeriod';
import type { AddPropertyRequest } from '../../../types';

type BucketFilter = 'all' | OwnerRequestBucket;
const BUCKETS: BucketFilter[] = ['pending', 'approved', 'rejected', 'all'];
const PAGE_SIZE = 12;

const OwnerListingRequestsPage: React.FC = () => {
    const { language } = useLanguage();
    const ar = language === 'ar';
    const [searchParams, setSearchParams] = useSearchParams();
    const { requests, rows, isLoading, isError, refetch } = useOwnerListingsData();
    const today = cairoToday();

    const bucket = (BUCKETS.includes(searchParams.get('status') as BucketFilter) ? searchParams.get('status') : 'all') as BucketFilter;
    const [search, setSearch] = useState('');
    const [cooperation, setCooperation] = useState<'all' | 'commission' | 'paid_listing'>('all');
    const [page, setPage] = useState(1);

    const setBucket = (value: BucketFilter) =>
        setSearchParams((prev) => {
            if (value === 'all') prev.delete('status');
            else prev.set('status', value);
            return prev;
        }, { replace: true });

    const listingByRequest = useMemo(() => new Map(rows.filter((r) => r.property.sourceRequestId).map((r) => [r.property.sourceRequestId!, r])), [rows]);

    const counts = useMemo(() => {
        const out = { all: requests.length, pending: 0, approved: 0, rejected: 0 } as Record<BucketFilter, number>;
        requests.forEach((r) => { out[getOwnerRequestBucket(r)] += 1; });
        return out;
    }, [requests]);

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase();
        return requests
            .filter((r) => bucket === 'all' || getOwnerRequestBucket(r) === bucket)
            .filter((r) => cooperation === 'all' || r.cooperationType === cooperation)
            .filter((r) => {
                if (!term) return true;
                const pd = (r.propertyDetails || {}) as any;
                return [r.customerName, r.customerPhone, pd.title?.ar, pd.title?.en, pd.address, (r as any).createdPropertyReference]
                    .some((v) => String(v || '').toLowerCase().includes(term));
            })
            // pending: oldest first (waiting longest); otherwise newest first
            .sort((a, b) => (bucket === 'pending' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)));
    }, [requests, bucket, cooperation, search]);

    useEffect(() => { setPage(1); }, [bucket, cooperation, search]);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const waitingDays = (r: AddPropertyRequest) => Math.max(0, Math.round((Date.now() - new Date(r.createdAt).getTime()) / 86400000));
    const summary = (r: AddPropertyRequest) => {
        const pd = (r.propertyDetails || {}) as any;
        const titleText = pd.title?.[language] || pd.title?.ar;
        const parts = [pd.propertyType?.[language] || pd.propertyType?.ar, pd.area ? `${pd.area} م²` : '', pd.purpose?.[language] || pd.purpose?.ar].filter(Boolean);
        const price = Number(pd.price) ? `${Number(pd.price).toLocaleString(ar ? 'ar-EG' : 'en-US')} ${ar ? 'ج.م' : 'EGP'}` : '';
        return { titleText, line: parts.join(' · '), price, image: (r.images || [])[0] };
    };
    const period = (r: AddPropertyRequest) => {
        const pd = (r.propertyDetails || {}) as any;
        const start = toDateInput(pd.listingStartDate);
        if (!start) return null;
        return { start, end: toDateInput(pd.listingEndDate), late: start < today && getOwnerRequestBucket(r) === 'pending' };
    };
    const statusLabel = (s: string) => (REQUEST_STATUS_LABELS[s] ? (ar ? REQUEST_STATUS_LABELS[s].ar : REQUEST_STATUS_LABELS[s].en) : s);
    const bucketTone: Record<OwnerRequestBucket, string> = {
        pending: 'bg-amber-50 text-amber-700 border-amber-200',
        approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        rejected: 'bg-red-50 text-red-700 border-red-200',
    };

    const Linked: React.FC<{ r: AddPropertyRequest }> = ({ r }) => {
        const linked = listingByRequest.get(r.id);
        if (!linked) return <span className="text-xs text-gray-400">—</span>;
        return (
            <Link to={`/admin/owner-listings/listings?highlight=${linked.property.id}`} className="text-xs font-semibold text-amber-600 hover:underline">
                {linked.property.referenceNumber || (ar ? 'العقار' : 'Listing')}
            </Link>
        );
    };

    const renderTable = (items: AddPropertyRequest[]) => (
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow border border-gray-200 dark:border-gray-700 overflow-x-auto">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>{ar ? 'التاريخ' : 'Date'}</TableHead>
                        <TableHead>{ar ? 'المالك' : 'Owner'}</TableHead>
                        <TableHead>{ar ? 'العقار' : 'Property'}</TableHead>
                        <TableHead>{ar ? 'المدة المطلوبة' : 'Requested period'}</TableHead>
                        <TableHead>{ar ? 'طريقة العرض' : 'Cooperation'}</TableHead>
                        <TableHead>{ar ? 'الحالة' : 'Status'}</TableHead>
                        <TableHead>{ar ? 'العقار المنشور' : 'Listing'}</TableHead>
                        <TableHead />
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {items.map((r) => {
                        const s = summary(r);
                        const per = period(r);
                        const b = getOwnerRequestBucket(r);
                        const wa = whatsappLink(r.customerPhone);
                        return (
                            <TableRow key={r.id}>
                                <TableCell className="whitespace-nowrap text-xs">
                                    <div dir="ltr">{toDateInput(r.createdAt)}</div>
                                    {b === 'pending' && (
                                        <div className={`font-semibold ${waitingDays(r) >= 3 ? 'text-red-600' : 'text-gray-500'}`}>
                                            {waitingDays(r) === 0 ? (ar ? 'النهارده' : 'today') : ar ? `مستني ${waitingDays(r)} يوم` : `waiting ${waitingDays(r)}d`}
                                        </div>
                                    )}
                                </TableCell>
                                <TableCell>
                                    <div className="text-sm font-semibold text-gray-900 dark:text-white">{r.customerName}</div>
                                    <div className="text-xs text-gray-500 flex gap-2 items-center">
                                        <a href={`tel:${r.customerPhone}`} dir="ltr" className="hover:text-amber-600">{r.customerPhone}</a>
                                        {wa && <a href={wa} target="_blank" rel="noreferrer" className="text-emerald-600 hover:underline">{ar ? 'واتساب' : 'WhatsApp'}</a>}
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2 min-w-[220px]">
                                        {s.image && <img src={s.image} alt="" className="w-12 h-12 rounded object-cover" loading="lazy" />}
                                        <div className="min-w-0">
                                            <div className="text-sm font-semibold truncate max-w-[240px] text-gray-900 dark:text-white">{s.titleText || s.line || '—'}</div>
                                            <div className="text-xs text-gray-500 truncate max-w-[240px]">{s.titleText ? s.line : ''} {s.price && `· ${s.price}`}</div>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell className="text-xs whitespace-nowrap">
                                    {per ? (
                                        <>
                                            <div dir="ltr" className="font-mono">{per.start} → {per.end || '∞'}</div>
                                            {per.late && <div className="text-orange-600">{ar ? 'البداية فاتت' : 'start passed'}</div>}
                                        </>
                                    ) : <span className="text-gray-400">—</span>}
                                </TableCell>
                                <TableCell className="text-xs whitespace-nowrap">
                                    {r.cooperationType === 'paid_listing' ? (ar ? 'عرض مدفوع' : 'Paid listing') : (ar ? 'عمولة' : 'Commission')}
                                    {(r as any).paymentStatus && <div className="text-gray-400">{paymentStatusLabel((r as any).paymentStatus, ar)}</div>}
                                </TableCell>
                                <TableCell>
                                    <span className={`inline-flex px-2 py-0.5 rounded border text-xs font-semibold ${bucketTone[b]}`}>{statusLabel(r.status)}</span>
                                </TableCell>
                                <TableCell><Linked r={r} /></TableCell>
                                <TableCell>
                                    <Link to={`/admin/properties/listing-requests/${r.id}`}>
                                        <Button size="sm" variant={b === 'pending' ? 'primary' : 'ghost'}>{b === 'pending' ? (ar ? 'مراجعة' : 'Review') : (ar ? 'عرض' : 'Open')}</Button>
                                    </Link>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );

    const renderCard = (r: AddPropertyRequest) => {
        const s = summary(r);
        const per = period(r);
        const b = getOwnerRequestBucket(r);
        return (
            <Card key={r.id}>
                <CardContent className="p-4 space-y-2">
                    <div className="flex justify-between gap-2">
                        <h3 className="font-bold text-gray-900 dark:text-white truncate">{s.titleText || s.line}</h3>
                        <span className={`inline-flex px-2 py-0.5 rounded border text-xs font-semibold whitespace-nowrap ${bucketTone[b]}`}>{statusLabel(r.status)}</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">{r.customerName} · <span dir="ltr">{r.customerPhone}</span></p>
                    {per && <p className="text-xs text-gray-500" dir="ltr">{per.start} → {per.end || '∞'}</p>}
                    <div className="flex justify-between items-center pt-2">
                        <Linked r={r} />
                        <Link to={`/admin/properties/listing-requests/${r.id}`}><Button size="sm">{b === 'pending' ? (ar ? 'مراجعة' : 'Review') : (ar ? 'عرض' : 'Open')}</Button></Link>
                    </div>
                </CardContent>
            </Card>
        );
    };

    if (isError) return <ErrorState onRetry={refetch} />;

    const bucketLabel: Record<BucketFilter, string> = {
        pending: ar ? 'تنتظر المراجعة' : 'To review',
        approved: ar ? 'مقبولة' : 'Approved',
        rejected: ar ? 'مرفوضة' : 'Rejected',
        all: ar ? 'الكل' : 'All',
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
                {BUCKETS.map((f) => (
                    <button
                        key={f}
                        type="button"
                        onClick={() => setBucket(f)}
                        className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                            bucket === f
                                ? 'bg-amber-500 border-amber-500 text-white'
                                : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-amber-400'
                        }`}
                    >
                        {bucketLabel[f]} <span className="opacity-75">({counts[f]})</span>
                    </button>
                ))}
            </div>
            <div className="flex flex-wrap gap-3 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
                <Input
                    placeholder={ar ? 'بحث باسم المالك أو رقمه أو العنوان' : 'Search owner, phone or title'}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="max-w-sm"
                />
                <Select value={cooperation} onChange={(e) => setCooperation(e.target.value as any)} className="max-w-[180px]">
                    <option value="all">{ar ? 'كل طرق العرض' : 'All cooperation'}</option>
                    <option value="commission">{ar ? 'عمولة' : 'Commission'}</option>
                    <option value="paid_listing">{ar ? 'عرض مدفوع' : 'Paid listing'}</option>
                </Select>
            </div>
            {isLoading ? (
                <TableSkeleton cols={8} rows={5} />
            ) : (
                <ResponsiveList
                    items={pageItems}
                    renderTable={renderTable}
                    renderCard={renderCard}
                    emptyState={<div className="text-center py-12 text-gray-500">{ar ? 'مفيش طلبات هنا.' : 'No requests here.'}</div>}
                />
            )}
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
    );
};

export default OwnerListingRequestsPage;
