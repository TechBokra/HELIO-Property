import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLanguage } from '../../shared/LanguageContext';
import { useToast } from '../../shared/ToastContext';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/Table';
import { Card, CardContent } from '../../ui/Card';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import Pagination from '../../shared/Pagination';
import { ResponsiveList } from '../../shared/ResponsiveList';
import TableSkeleton from '../../shared/TableSkeleton';
import ErrorState from '../../shared/ErrorState';
import ConfirmationModal from '../../shared/ConfirmationModal';
import { useOwnerListingsData, type OwnerListingRow } from './useOwnerListingsData';
import ListingPeriodModal, { type ListingPeriodAction } from './ListingPeriodModal';
import { archiveListingNow, updateProperty } from '../../../services/properties';
import { invalidateAllPropertyQueries } from '../../../utils/queryInvalidation';
import { cairoToday, toDateInput } from '../../../utils/listingPeriod';
import {
    OWNER_LISTING_STATE_LABELS,
    daysLeft,
    periodLength,
    whatsappLink,
    type OwnerListingState,
    paymentStatusLabel,
} from '../../../utils/ownerListings';
import type { Property } from '../../../types';

type StateFilter = 'all' | 'live' | 'expiring' | 'scheduled' | 'archived' | 'draft' | 'sold';
const STATE_FILTERS: StateFilter[] = ['all', 'live', 'expiring', 'scheduled', 'archived', 'draft', 'sold'];
const PAGE_SIZE = 12;

const matchesState = (state: OwnerListingState, filter: StateFilter) => {
    if (filter === 'all') return true;
    if (filter === 'live') return state === 'live' || state === 'expiring';
    if (filter === 'archived') return state === 'ended' || state === 'archived';
    return state === filter;
};

const contactTimeLabel = (value: string | undefined, ar: boolean) => {
    const map: Record<string, [string, string]> = { morning: ['صباحاً', 'Morning'], afternoon: ['بعد الظهر', 'Afternoon'], evening: ['مساءً', 'Evening'] };
    return value && map[value] ? map[value][ar ? 0 : 1] : '';
};

const OwnerListingsPage: React.FC = () => {
    const { language } = useLanguage();
    const ar = language === 'ar';
    const { showToast } = useToast();
    const queryClient = useQueryClient();
    const [searchParams, setSearchParams] = useSearchParams();
    const { rows, isLoading, isError, refetch } = useOwnerListingsData();
    const today = cairoToday();

    const stateFilter = (STATE_FILTERS.includes(searchParams.get('state') as StateFilter) ? searchParams.get('state') : 'all') as StateFilter;
    const highlightId = searchParams.get('highlight');
    const [search, setSearch] = useState('');
    const [purpose, setPurpose] = useState<'all' | 'For Sale' | 'For Rent'>('all');
    const [cooperation, setCooperation] = useState<'all' | 'commission' | 'paid_listing'>('all');
    const [sort, setSort] = useState<'ending' | 'newest' | 'oldest' | 'price'>('ending');
    const [page, setPage] = useState(1);
    const [periodTarget, setPeriodTarget] = useState<{ property: Property; action: ListingPeriodAction } | null>(null);
    const [confirm, setConfirm] = useState<{ property: Property; kind: 'archive' | 'sold' } | null>(null);

    const setStateFilter = (value: StateFilter) => {
        setSearchParams((prev) => {
            if (value === 'all') prev.delete('state');
            else prev.set('state', value);
            prev.delete('highlight');
            return prev;
        }, { replace: true });
    };

    const counts = useMemo(() => {
        const out = {} as Record<StateFilter, number>;
        STATE_FILTERS.forEach((f) => { out[f] = rows.filter((r) => matchesState(r.state, f)).length; });
        return out;
    }, [rows]);

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase();
        const list = rows.filter((r) => {
            if (!matchesState(r.state, stateFilter)) return false;
            if (purpose !== 'all' && r.property.status?.en !== purpose) return false;
            if (cooperation !== 'all' && r.request?.cooperationType !== cooperation) return false;
            if (!term) return true;
            const p = r.property;
            return [p.title?.ar, p.title?.en, p.referenceNumber, p.address?.ar, r.request?.customerName, r.request?.customerPhone]
                .some((v) => String(v || '').toLowerCase().includes(term));
        });
        const endKey = (r: OwnerListingRow) => {
            const d = daysLeft(r.property, today);
            return d === null ? Number.MAX_SAFE_INTEGER : d;
        };
        return list.sort((a, b) => {
            if (sort === 'ending') return endKey(a) - endKey(b);
            if (sort === 'price') return (b.property.priceNumeric || 0) - (a.property.priceNumeric || 0);
            const ad = String(a.property.listingStartDate || ''), bd = String(b.property.listingStartDate || '');
            return sort === 'newest' ? bd.localeCompare(ad) : ad.localeCompare(bd);
        });
    }, [rows, stateFilter, purpose, cooperation, search, sort, today]);

    useEffect(() => { setPage(1); }, [stateFilter, purpose, cooperation, search, sort]);
    useEffect(() => {
        if (!highlightId) return;
        const index = filtered.findIndex((r) => r.property.id === highlightId);
        if (index >= 0) setPage(Math.floor(index / PAGE_SIZE) + 1);
    }, [highlightId, filtered]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const actionMutation = useMutation({
        mutationFn: async ({ property, kind }: { property: Property; kind: 'archive' | 'sold' }) =>
            kind === 'archive'
                ? archiveListingNow(property.id)
                : updateProperty(property.id, { listingStatus: 'sold', availabilityStatus: 'sold' }),
        onSuccess: (updated, vars) => {
            invalidateAllPropertyQueries(queryClient, { propertyId: updated?.id, partnerId: updated?.partnerId, projectId: updated?.projectId });
            showToast(
                vars.kind === 'archive' ? (ar ? 'تم سحب العقار من العرض وأرشفته' : 'Listing archived') : (ar ? 'تم تعليم العقار كمباع/مؤجر' : 'Marked as sold/rented'),
                'success'
            );
            setConfirm(null);
        },
        onError: (err: any) => showToast(err?.message || (ar ? 'تعذر تنفيذ الإجراء' : 'Action failed'), 'error'),
    });

    const title = (p: Property) => p.title?.[language] || p.title?.ar || p.title?.en || '';

    const StateBadge: React.FC<{ state: OwnerListingState }> = ({ state }) => {
        const l = OWNER_LISTING_STATE_LABELS[state];
        return <span className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold whitespace-nowrap ${l.className}`}>{ar ? l.ar : l.en}</span>;
    };

    const PeriodCell: React.FC<{ row: OwnerListingRow }> = ({ row }) => {
        const p = row.property;
        const start = toDateInput(p.listingStartDate);
        const end = toDateInput(p.listingEndDate);
        const length = periodLength(p);
        const left = daysLeft(p, today);
        const elapsed = length && left !== null ? Math.min(100, Math.max(0, Math.round(((length - left) / length) * 100))) : null;
        return (
            <div className="min-w-[150px]">
                <div className="text-xs font-mono text-gray-700 dark:text-gray-300" dir="ltr">{start || '—'} → {end || '∞'}</div>
                {elapsed !== null && (row.state === 'live' || row.state === 'expiring') && (
                    <div className="mt-1 h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                        <div className={`h-full rounded-full ${row.state === 'expiring' ? 'bg-orange-500' : 'bg-emerald-500'}`} style={{ width: `${elapsed}%` }} />
                    </div>
                )}
                <div className="text-[11px] text-gray-500 mt-0.5">
                    {row.state === 'scheduled' && start && (ar ? `يبدأ بعد ${Math.max(0, Math.round((new Date(`${start}T12:00:00Z`).getTime() - new Date(`${today}T12:00:00Z`).getTime()) / 86400000))} يوم` : 'starts later')}
                    {(row.state === 'live' || row.state === 'expiring') && left !== null && (left === 0 ? (ar ? 'آخر يوم النهارده' : 'last day today') : ar ? `باقي ${left} يوم` : `${left} days left`)}
                    {(row.state === 'live') && left === null && (ar ? 'بدون تاريخ نهاية' : 'open-ended')}
                    {length !== null && <span className="text-gray-400"> · {ar ? `المدة ${length} يوم` : `${length}-day period`}</span>}
                </div>
            </div>
        );
    };

    const Actions: React.FC<{ row: OwnerListingRow; compact?: boolean }> = ({ row, compact }) => {
        const p = row.property;
        const active = row.state === 'live' || row.state === 'expiring' || row.state === 'scheduled';
        const canRepublish = row.state === 'ended' || row.state === 'archived';
        const wa = whatsappLink(row.request?.customerPhone);
        return (
            <div className={`flex flex-wrap items-center gap-1.5 ${compact ? '' : 'min-w-[220px]'}`}>
                {active && <Button size="sm" variant="outline" onClick={() => setPeriodTarget({ property: p, action: 'extend' })}>{ar ? 'تمديد' : 'Extend'}</Button>}
                {canRepublish && <Button size="sm" onClick={() => setPeriodTarget({ property: p, action: 'republish' })}>{ar ? 'إعادة نشر' : 'Republish'}</Button>}
                {row.state === 'draft' && (
                    <Link to={`/admin/properties/edit/${p.id}`}><Button size="sm">{ar ? 'استكمال ونشر' : 'Complete & publish'}</Button></Link>
                )}
                <Link to={`/admin/properties/edit/${p.id}`}><Button size="sm" variant="ghost">{ar ? 'تعديل' : 'Edit'}</Button></Link>
                <Link to={`/properties/${p.id}`} target="_blank"><Button size="sm" variant="ghost">{ar ? 'معاينة' : 'View'}</Button></Link>
                {p.sourceRequestId && (
                    <Link to={`/admin/properties/listing-requests/${p.sourceRequestId}`}><Button size="sm" variant="ghost">{ar ? 'الطلب' : 'Request'}</Button></Link>
                )}
                {wa && <a href={wa} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost">{ar ? 'واتساب' : 'WhatsApp'}</Button></a>}
                {active && (
                    <>
                        <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setConfirm({ property: p, kind: 'archive' })}>{ar ? 'أرشفة' : 'Archive'}</Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirm({ property: p, kind: 'sold' })}>{ar ? 'تم البيع' : 'Sold'}</Button>
                    </>
                )}
            </div>
        );
    };

    const OwnerCell: React.FC<{ row: OwnerListingRow }> = ({ row }) => {
        const r = row.request as any;
        if (!r) return <span className="text-xs text-gray-400">—</span>;
        return (
            <div className="text-xs space-y-0.5 min-w-[130px]">
                <div className="font-semibold text-gray-900 dark:text-white text-sm">{r.customerName}</div>
                <a href={`tel:${r.customerPhone}`} className="text-gray-600 dark:text-gray-400 hover:text-amber-600 block" dir="ltr">{r.customerPhone}</a>
                <div className="text-gray-400">
                    {r.cooperationType === 'paid_listing' ? (ar ? 'عرض مدفوع' : 'Paid listing') : (ar ? 'عمولة' : 'Commission')}
                    {r.paymentStatus ? ` · ${paymentStatusLabel(r.paymentStatus, ar)}` : ''}
                    {r.contactTime ? ` · ${contactTimeLabel(r.contactTime, ar)}` : ''}
                </div>
            </div>
        );
    };

    const renderTable = (items: OwnerListingRow[]) => (
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow border border-gray-200 dark:border-gray-700 overflow-x-auto">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>{ar ? 'العقار' : 'Property'}</TableHead>
                        <TableHead>{ar ? 'المالك' : 'Owner'}</TableHead>
                        <TableHead>{ar ? 'السعر' : 'Price'}</TableHead>
                        <TableHead>{ar ? 'مدة العرض' : 'Period'}</TableHead>
                        <TableHead>{ar ? 'الحالة' : 'Status'}</TableHead>
                        <TableHead>{ar ? 'الإجراءات' : 'Actions'}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {items.map((row) => {
                        const p = row.property;
                        return (
                            <TableRow key={p.id} className={highlightId === p.id ? 'bg-amber-50 dark:bg-amber-900/10' : ''}>
                                <TableCell>
                                    <div className="flex items-center gap-3 min-w-[240px]">
                                        <img src={p.imageUrl} alt="" className="w-14 h-14 rounded-md object-cover" loading="lazy" />
                                        <div className="min-w-0">
                                            <div className="font-semibold text-gray-900 dark:text-white truncate max-w-[260px]">{title(p)}</div>
                                            <div className="text-xs text-gray-500 truncate max-w-[260px]">
                                                <span className="font-mono">{p.referenceNumber || p.id.slice(0, 8)}</span> · {p.type?.[language]} · {p.status?.[language]}
                                            </div>
                                            <div className="text-xs text-gray-400 truncate max-w-[260px]">{p.address?.[language] || p.address?.ar}</div>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell><OwnerCell row={row} /></TableCell>
                                <TableCell className="whitespace-nowrap text-sm font-semibold">{p.price?.[language] || p.price?.ar}</TableCell>
                                <TableCell><PeriodCell row={row} /></TableCell>
                                <TableCell>
                                    <StateBadge state={row.state} />
                                    {p.verificationStatus === 'verified' && <div className="text-[11px] text-emerald-600 mt-1">✓ {ar ? 'موثق' : 'Verified'}</div>}
                                </TableCell>
                                <TableCell><Actions row={row} /></TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );

    const renderCard = (row: OwnerListingRow) => {
        const p = row.property;
        return (
            <Card key={p.id} className={`overflow-hidden ${highlightId === p.id ? 'ring-2 ring-amber-500' : ''}`}>
                <div className="relative">
                    <img src={p.imageUrl} alt="" className="w-full h-36 object-cover" loading="lazy" />
                    <div className="absolute top-2 start-2"><StateBadge state={row.state} /></div>
                </div>
                <CardContent className="p-4 space-y-3">
                    <div>
                        <h3 className="font-bold text-gray-900 dark:text-white truncate">{title(p)}</h3>
                        <p className="text-sm font-semibold text-amber-600">{p.price?.[language]}</p>
                    </div>
                    <OwnerCell row={row} />
                    <PeriodCell row={row} />
                    <Actions row={row} compact />
                </CardContent>
            </Card>
        );
    };

    if (isError) return <ErrorState onRetry={refetch} />;

    return (
        <div className="space-y-4">
            <ListingPeriodModal property={periodTarget?.property || null} action={periodTarget?.action || 'extend'} onClose={() => setPeriodTarget(null)} />
            {confirm && (
                <ConfirmationModal
                    isOpen
                    onClose={() => setConfirm(null)}
                    onConfirm={() => actionMutation.mutate(confirm)}
                    title={confirm.kind === 'archive' ? (ar ? 'أرشفة العقار' : 'Archive listing') : (ar ? 'تم البيع / التأجير' : 'Mark as sold')}
                    message={confirm.kind === 'archive'
                        ? (ar ? `هيتشال «${title(confirm.property)}» من الموقع فوراً ويتنقل للأرشيف، وتقدر تعيد نشره بعدين.` : 'The listing is removed from the site now and kept in the archive; you can republish it later.')
                        : (ar ? `هيتعلم «${title(confirm.property)}» إنه اتباع/اتأجر.` : 'The listing will be marked as sold/rented.')}
                    confirmText={confirm.kind === 'archive' ? (ar ? 'أرشفة' : 'Archive') : (ar ? 'تأكيد' : 'Confirm')}
                />
            )}

            <div className="flex flex-wrap gap-2">
                {STATE_FILTERS.map((f) => {
                    const label = f === 'all'
                        ? (ar ? 'الكل' : 'All')
                        : f === 'archived'
                            ? (ar ? 'مؤرشف' : 'Archived')
                            : (ar ? OWNER_LISTING_STATE_LABELS[f].ar : OWNER_LISTING_STATE_LABELS[f].en);
                    return (
                        <button
                            key={f}
                            type="button"
                            onClick={() => setStateFilter(f)}
                            className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                                stateFilter === f
                                    ? 'bg-amber-500 border-amber-500 text-white'
                                    : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-amber-400'
                            }`}
                        >
                            {label} <span className="opacity-75">({counts[f]})</span>
                        </button>
                    );
                })}
            </div>

            <div className="flex flex-wrap gap-3 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
                <Input
                    placeholder={ar ? 'بحث بالعنوان، الكود، اسم المالك أو رقمه' : 'Search title, code, owner name or phone'}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="max-w-sm"
                />
                <Select value={purpose} onChange={(e) => setPurpose(e.target.value as any)} className="max-w-[160px]">
                    <option value="all">{ar ? 'بيع وإيجار' : 'Sale & rent'}</option>
                    <option value="For Sale">{ar ? 'للبيع' : 'For sale'}</option>
                    <option value="For Rent">{ar ? 'للإيجار' : 'For rent'}</option>
                </Select>
                <Select value={cooperation} onChange={(e) => setCooperation(e.target.value as any)} className="max-w-[180px]">
                    <option value="all">{ar ? 'كل طرق العرض' : 'All cooperation'}</option>
                    <option value="commission">{ar ? 'عمولة' : 'Commission'}</option>
                    <option value="paid_listing">{ar ? 'عرض مدفوع' : 'Paid listing'}</option>
                </Select>
                <Select value={sort} onChange={(e) => setSort(e.target.value as any)} className="max-w-[200px]">
                    <option value="ending">{ar ? 'الأقرب للانتهاء' : 'Ending soonest'}</option>
                    <option value="newest">{ar ? 'الأحدث بداية' : 'Newest start'}</option>
                    <option value="oldest">{ar ? 'الأقدم بداية' : 'Oldest start'}</option>
                    <option value="price">{ar ? 'الأعلى سعراً' : 'Highest price'}</option>
                </Select>
            </div>

            {isLoading ? (
                <TableSkeleton cols={6} rows={5} />
            ) : (
                <ResponsiveList
                    items={pageItems}
                    renderTable={renderTable}
                    renderCard={renderCard}
                    emptyState={
                        <div className="text-center py-12 text-gray-500">
                            {rows.length === 0
                                ? (ar ? 'لسه مفيش عقارات من طلبات الملاك. أول ما توافق على طلب هيظهر هنا.' : 'No owner listings yet. Approved requests appear here.')
                                : (ar ? 'مفيش عقارات مطابقة للفلتر.' : 'No listings match these filters.')}
                        </div>
                    }
                />
            )}
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
    );
};

export default OwnerListingsPage;
