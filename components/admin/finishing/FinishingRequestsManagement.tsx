import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getAllLeads } from '../../../services/leads';
import { getAllPartnersForAdmin } from '../../../services/partners';
import { getAllFinishingQuotes } from '../../../services/finishing';
import { useLanguage } from '../../shared/LanguageContext';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/Table';
import Pagination from '../../shared/Pagination';
import { Card, CardContent } from '../../ui/Card';
import { StatusBadge } from '../../ui/StatusBadge';
import { ResponsiveList } from '../../shared/ResponsiveList';
import { useCityScopedRecords } from '@/hooks/useCityScopedRecords';
import { useCityStore } from '../../../store/useCityStore';
import {
    isFinishingLead,
    getFinishingBucket,
    getLeadPartnerId,
    buildPartnerNameMap,
    FINISHING_BUCKET_LABELS,
    FinishingBucket,
} from '../../../utils/finishingAdmin';
import { formatDisplayDate } from '../../../utils/listingPeriod';
import type { Lead } from '../../../types';

const PAGE_SIZE = 12;
const BUCKETS: FinishingBucket[] = ['new', 'followUp', 'execution', 'completed', 'cancelled'];

const FinishingRequestsManagement: React.FC = () => {
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const L = (ar: string, en: string) => (isAr ? ar : en);
    const [params, setParams] = useSearchParams();
    const bucket = (params.get('bucket') as FinishingBucket | null) || 'all';
    const partnerFilter = params.get('partner') || 'all';
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const cities = useCityStore((s) => s.cities);

    const leadsQuery = useQuery({ queryKey: ['allLeads'], queryFn: getAllLeads });
    const partnersQuery = useQuery({ queryKey: ['allPartnersAdmin'], queryFn: getAllPartnersForAdmin });
    const quotesQuery = useQuery({ queryKey: ['allFinishingQuotes'], queryFn: getAllFinishingQuotes });

    const scoped = useCityScopedRecords(leadsQuery.data);
    const finishing = useMemo(() => scoped.filter(isFinishingLead), [scoped]);
    const partnerNames = useMemo(() => buildPartnerNameMap(partnersQuery.data, isAr), [partnersQuery.data, isAr]);
    const quoteCount = useMemo(() => {
        const m = new Map<string, number>();
        (quotesQuery.data || []).forEach((q) => m.set(q.requestId, (m.get(q.requestId) || 0) + 1));
        return m;
    }, [quotesQuery.data]);

    const partnerOptions = useMemo(() => {
        const ids = new Set(finishing.map(getLeadPartnerId).filter(Boolean) as string[]);
        return [...ids].map((id) => ({ id, name: partnerNames.get(id) || id.slice(0, 8) })).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    }, [finishing, partnerNames]);

    const bucketCounts = useMemo(() => {
        const c: Record<string, number> = { all: finishing.length };
        finishing.forEach((l) => { const b = getFinishingBucket(l.status); c[b] = (c[b] || 0) + 1; });
        return c;
    }, [finishing]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return finishing
            .filter((l) => bucket === 'all' || getFinishingBucket(l.status) === bucket)
            .filter((l) => partnerFilter === 'all' || (partnerFilter === 'none' ? !getLeadPartnerId(l) : getLeadPartnerId(l) === partnerFilter))
            .filter((l) => !q || [l.customerName, l.customerPhone, l.serviceTitle].some((v) => (v || '').toLowerCase().includes(q)))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }, [finishing, bucket, partnerFilter, search]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const pageItems = filtered.slice((Math.min(page, totalPages) - 1) * PAGE_SIZE, Math.min(page, totalPages) * PAGE_SIZE);

    const setParam = (key: string, value: string) => {
        const next = new URLSearchParams(params);
        if (value === 'all') next.delete(key); else next.set(key, value);
        setParams(next, { replace: true });
        setPage(1);
    };

    const cityName = (id?: string) => {
        const c = cities?.find((x) => x.id === id);
        return c ? (isAr ? c.name.ar : c.name.en) : id || '—';
    };
    const partnerCell = (l: Lead) => {
        const pid = getLeadPartnerId(l);
        if (!pid) return <span className="text-red-600 text-xs font-semibold">{L('بدون شركة', 'No company')}</span>;
        return <Link to={`/admin/partners/edit/${pid}`} className="hover:text-amber-600">{partnerNames.get(pid) || L('شريك', 'Partner')}</Link>;
    };
    const detailsLink = (l: Lead) => `/admin/platform-finishing/requests/${l.id}`;

    const renderTable = (items: Lead[]) => (
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow border border-gray-200 dark:border-gray-700 overflow-hidden">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>{L('العميل', 'Client')}</TableHead>
                        <TableHead>{L('الخدمة المطلوبة', 'Service')}</TableHead>
                        <TableHead>{L('الشركة / المهندس', 'Company / engineer')}</TableHead>
                        <TableHead>{L('المدينة', 'City')}</TableHead>
                        <TableHead>{L('العروض', 'Quotes')}</TableHead>
                        <TableHead>{L('التاريخ', 'Date')}</TableHead>
                        <TableHead>{L('الحالة', 'Status')}</TableHead>
                        <TableHead />
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {items.map((l) => (
                        <TableRow key={l.id}>
                            <TableCell className="font-medium">
                                {l.customerName}
                                <div className="text-xs text-gray-500" dir="ltr">{l.customerPhone}</div>
                            </TableCell>
                            <TableCell><div className="max-w-xs truncate" title={l.serviceTitle}>{l.serviceTitle || '—'}</div></TableCell>
                            <TableCell>{partnerCell(l)}</TableCell>
                            <TableCell>{cityName(l.cityId)}</TableCell>
                            <TableCell>{quoteCount.get(l.id) || 0}</TableCell>
                            <TableCell className="whitespace-nowrap">{formatDisplayDate(l.createdAt, language)}</TableCell>
                            <TableCell><StatusBadge status={l.status} /></TableCell>
                            <TableCell><Link to={detailsLink(l)} className="text-amber-600 text-sm font-semibold hover:underline whitespace-nowrap">{L('التفاصيل', 'Details')}</Link></TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );

    const renderCard = (l: Lead) => (
        <Link key={l.id} to={detailsLink(l)}>
            <Card>
                <CardContent className="p-4 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                            <h3 className="font-bold text-gray-900 dark:text-white truncate">{l.serviceTitle || L('طلب تشطيب', 'Finishing request')}</h3>
                            <p className="text-sm text-gray-500">{l.customerName}</p>
                        </div>
                        <StatusBadge status={l.status} />
                    </div>
                    <div className="text-xs text-gray-500 flex flex-wrap gap-x-3 gap-y-1">
                        <span>{partnerCell(l)}</span>
                        <span>{cityName(l.cityId)}</span>
                        <span>{L('العروض', 'Quotes')}: {quoteCount.get(l.id) || 0}</span>
                        <span>{formatDisplayDate(l.createdAt, language)}</span>
                    </div>
                </CardContent>
            </Card>
        </Link>
    );

    return (
        <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap gap-2">
                {(['all', ...BUCKETS] as const).map((b) => (
                    <button
                        key={b}
                        onClick={() => setParam('bucket', b)}
                        className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${bucket === b ? 'bg-amber-500 text-white border-amber-500' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-amber-400'}`}
                    >
                        {b === 'all' ? L('الكل', 'All') : (isAr ? FINISHING_BUCKET_LABELS[b].ar : FINISHING_BUCKET_LABELS[b].en)}
                        <span className="opacity-70 ms-1">({bucketCounts[b] || 0})</span>
                    </button>
                ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
                <input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder={L('ابحث باسم العميل أو رقمه أو الخدمة', 'Search client, phone or service')}
                    className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
                />
                <select
                    value={partnerFilter}
                    onChange={(e) => setParam('partner', e.target.value)}
                    className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
                >
                    <option value="all">{L('كل الشركات', 'All companies')}</option>
                    <option value="none">{L('بدون شركة', 'No company')}</option>
                    {partnerOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
            </div>

            {leadsQuery.isLoading ? (
                <div className="p-8 text-center text-gray-500">{L('جاري تحميل الطلبات…', 'Loading requests…')}</div>
            ) : leadsQuery.isError ? (
                <div className="p-6 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">{L('تعذّر تحميل الطلبات.', 'Could not load requests.')}</div>
            ) : (
                <ResponsiveList
                    items={pageItems}
                    renderTable={renderTable}
                    renderCard={renderCard}
                    emptyState={<div className="text-center p-10 text-gray-500 border border-dashed rounded-lg">{L('مفيش طلبات بالفلتر ده.', 'No requests match these filters.')}</div>}
                />
            )}
            {totalPages > 1 && <Pagination currentPage={Math.min(page, totalPages)} totalPages={totalPages} onPageChange={setPage} />}
        </div>
    );
};

export default FinishingRequestsManagement;
