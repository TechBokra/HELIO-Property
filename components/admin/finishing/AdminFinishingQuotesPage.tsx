import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getAllLeads } from '../../../services/leads';
import { getAllPartnersForAdmin } from '../../../services/partners';
import { getAllFinishingQuotes } from '../../../services/finishing';
import { useLanguage } from '../../shared/LanguageContext';
import { Card, CardContent } from '../../ui/Card';
import { StatusBadge } from '../../ui/StatusBadge';
import { useCityScopedRecords } from '@/hooks/useCityScopedRecords';
import { isFinishingLead, buildPartnerNameMap, QUOTE_STATUS_LABELS, labelFor } from '../../../utils/finishingAdmin';
import { formatDisplayDate } from '../../../utils/listingPeriod';
import type { FinishingQuote } from '../../../types';

const QUOTE_TONE: Record<string, string> = {
    submitted: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300',
    accepted: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
    rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

/**
 * Admin view of every quote companies sent, grouped by request, so the cheapest/accepted
 * offer per request is visible at a glance. Accepting a quote stays with the client.
 */
const AdminFinishingQuotesPage: React.FC = () => {
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const L = (ar: string, en: string) => (isAr ? ar : en);
    const [status, setStatus] = useState<'all' | 'submitted' | 'accepted' | 'rejected'>('all');

    const leadsQuery = useQuery({ queryKey: ['allLeads'], queryFn: getAllLeads });
    const partnersQuery = useQuery({ queryKey: ['allPartnersAdmin'], queryFn: getAllPartnersForAdmin });
    const quotesQuery = useQuery({ queryKey: ['allFinishingQuotes'], queryFn: getAllFinishingQuotes });

    const scoped = useCityScopedRecords(leadsQuery.data);
    const leadById = useMemo(() => new Map(scoped.filter(isFinishingLead).map((l) => [l.id, l])), [scoped]);
    const partnerNames = useMemo(() => buildPartnerNameMap(partnersQuery.data, isAr), [partnersQuery.data, isAr]);
    const money = useMemo(() => new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-EG', { maximumFractionDigits: 0 }), [isAr]);

    const groups = useMemo(() => {
        const byRequest = new Map<string, FinishingQuote[]>();
        (quotesQuery.data || [])
            .filter((q) => leadById.has(q.requestId))
            .filter((q) => status === 'all' || q.status === status)
            .forEach((q) => byRequest.set(q.requestId, [...(byRequest.get(q.requestId) || []), q]));
        return [...byRequest.entries()]
            .map(([requestId, quotes]) => ({ lead: leadById.get(requestId)!, quotes: quotes.sort((a, b) => a.totalPrice - b.totalPrice) }))
            .sort((a, b) => new Date(b.quotes[0].createdAt).getTime() - new Date(a.quotes[0].createdAt).getTime());
    }, [quotesQuery.data, leadById, status]);

    const all = (quotesQuery.data || []).filter((q) => leadById.has(q.requestId));
    const count = (s: string) => all.filter((q) => q.status === s).length;

    if (quotesQuery.isLoading || leadsQuery.isLoading) return <div className="p-8 text-center text-gray-500">{L('جاري التحميل…', 'Loading…')}</div>;
    if (quotesQuery.isError) return <div className="p-6 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">{L('تعذّر تحميل عروض الأسعار.', 'Could not load quotes.')}</div>;

    return (
        <div className="space-y-4 animate-fadeIn">
            <p className="text-sm text-gray-500 dark:text-gray-400">
                {L('عروض الأسعار اللي الشركات بعتتها لكل طلب، مرتبة من الأرخص. قبول العرض قرار العميل.', 'Quotes companies sent per request, cheapest first. Accepting is the client’s decision.')}
            </p>
            <div className="flex flex-wrap gap-2">
                {(['all', 'submitted', 'accepted', 'rejected'] as const).map((s) => (
                    <button
                        key={s}
                        onClick={() => setStatus(s)}
                        className={`px-3 py-1.5 rounded-full text-sm border ${status === s ? 'bg-amber-500 text-white border-amber-500' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'}`}
                    >
                        {s === 'all' ? L('الكل', 'All') : s === 'submitted' ? L('مستنية رد العميل', 'Awaiting client') : labelFor(QUOTE_STATUS_LABELS, s, isAr)}
                        <span className="opacity-70 ms-1">({s === 'all' ? all.length : count(s)})</span>
                    </button>
                ))}
            </div>

            {groups.length === 0 ? (
                <div className="text-center p-10 text-gray-500 border border-dashed rounded-lg">{L('مفيش عروض أسعار بالفلتر ده.', 'No quotes match.')}</div>
            ) : (
                groups.map(({ lead, quotes }) => (
                    <Card key={lead.id}>
                        <CardContent className="p-4 space-y-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <Link to={`/admin/platform-finishing/requests/${lead.id}`} className="font-bold text-gray-900 dark:text-white hover:text-amber-600">
                                        {lead.serviceTitle || L('طلب تشطيب', 'Finishing request')}
                                    </Link>
                                    <p className="text-xs text-gray-500">{lead.customerName} · {formatDisplayDate(lead.createdAt, language)}</p>
                                </div>
                                <StatusBadge status={lead.status} />
                            </div>
                            <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-100 dark:border-gray-800 rounded-lg">
                                {quotes.map((q, i) => (
                                    <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                                        <div className="min-w-0">
                                            <span className="font-semibold">{partnerNames.get(q.partnerId) || q.partnerName || L('شريك', 'Partner')}</span>
                                            {i === 0 && quotes.length > 1 && <span className="ms-2 text-xs text-emerald-700 bg-emerald-50 dark:bg-emerald-900/20 px-1.5 py-0.5 rounded">{L('الأرخص', 'Lowest')}</span>}
                                            <div className="text-xs text-gray-500">
                                                {q.executionTimelineDays ? L(`مدة التنفيذ ${q.executionTimelineDays} يوم`, `${q.executionTimelineDays} days`) : null}
                                                {q.warrantyMonths ? ` · ${L(`ضمان ${q.warrantyMonths} شهر`, `${q.warrantyMonths}-month warranty`)}` : null}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="font-bold whitespace-nowrap">{money.format(q.totalPrice)} {L('ج.م', 'EGP')}</span>
                                            <span className={`text-xs px-2 py-0.5 rounded-full ${QUOTE_TONE[q.status] || 'bg-gray-100 text-gray-700'}`}>{labelFor(QUOTE_STATUS_LABELS, q.status, isAr)}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                ))
            )}
        </div>
    );
};

export default AdminFinishingQuotesPage;
