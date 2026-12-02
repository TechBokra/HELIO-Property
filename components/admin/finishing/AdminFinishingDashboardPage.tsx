import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getAllLeads } from '../../../services/leads';
import { getAllPartnersForAdmin } from '../../../services/partners';
import { getAllFinishingQuotes } from '../../../services/finishing';
import { getAllPartnerFinishingServices } from '../../../services/finishingMarketplace';
import { useLanguage } from '../../shared/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { StatusBadge } from '../../ui/StatusBadge';
import { useCityScopedRecords } from '@/hooks/useCityScopedRecords';
import {
    isFinishingLead,
    computeFinishingStats,
    buildPartnerNameMap,
    getLeadPartnerId,
    FINISHING_BUCKET_LABELS,
    FinishingBucket,
    STALE_NEW_DAYS,
    daysSince,
    getFinishingBucket,
    isMisrouted,
} from '../../../utils/finishingAdmin';
import { formatDisplayDate } from '../../../utils/listingPeriod';

const BUCKET_ORDER: FinishingBucket[] = ['new', 'followUp', 'execution', 'completed', 'cancelled'];
const BUCKET_TONE: Record<FinishingBucket, string> = {
    new: 'border-t-sky-500',
    followUp: 'border-t-amber-500',
    execution: 'border-t-violet-500',
    completed: 'border-t-emerald-500',
    cancelled: 'border-t-gray-400',
};

const AdminFinishingDashboardPage: React.FC = () => {
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const L = (ar: string, en: string) => (isAr ? ar : en);

    const leadsQuery = useQuery({ queryKey: ['allLeads'], queryFn: getAllLeads });
    const partnersQuery = useQuery({ queryKey: ['allPartnersAdmin'], queryFn: getAllPartnersForAdmin });
    const quotesQuery = useQuery({ queryKey: ['allFinishingQuotes'], queryFn: getAllFinishingQuotes });
    const servicesQuery = useQuery({ queryKey: ['adminPartnerFinishingServices'], queryFn: getAllPartnerFinishingServices });

    const scopedLeads = useCityScopedRecords(leadsQuery.data);
    const finishingLeads = useMemo(() => scopedLeads.filter(isFinishingLead), [scopedLeads]);
    const leadIds = useMemo(() => new Set(finishingLeads.map((l) => l.id)), [finishingLeads]);
    const stats = useMemo(() => computeFinishingStats(finishingLeads), [finishingLeads]);
    const partnerNames = useMemo(() => buildPartnerNameMap(partnersQuery.data, isAr), [partnersQuery.data, isAr]);

    const quotes = useMemo(() => (quotesQuery.data || []).filter((q) => leadIds.has(q.requestId)), [quotesQuery.data, leadIds]);
    const openQuotes = quotes.filter((q) => q.status === 'submitted').length;
    const services = servicesQuery.data || [];
    const pendingServices = services.filter((s) => s.service.approvalStatus === 'pending').length;
    const approvedServices = services.filter((s) => s.service.approvalStatus === 'approved').length;
    const finishingCompanies = (partnersQuery.data || []).filter((p) => p.type === 'finishing' && p.status === 'active').length;

    const partnerTypes = useMemo(() => new Map((partnersQuery.data || []).map((p) => [p.id, String(p.type)])), [partnersQuery.data]);
    const attentionNote = (l: (typeof finishingLeads)[number]): string | null => {
        if (!getLeadPartnerId(l)) return L('الطلب مش متوجّه لأي شركة', 'Not routed to any company');
        if (isMisrouted(l, partnerTypes)) return L('متحوّل لجهة مش شركة تشطيب، حوّله لشركة مناسبة', 'Routed to a non-finishing provider; reassign it');
        if (getFinishingBucket(l.status) === 'new' && daysSince(l.createdAt) >= STALE_NEW_DAYS)
            return L(`جديد من ${daysSince(l.createdAt)} يوم ومحدش رد`, `New for ${daysSince(l.createdAt)} days`);
        return null;
    };
    const needsAttention = useMemo(() => {
        return finishingLeads
            .filter((l) => attentionNote(l) !== null)
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
            .slice(0, 6);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [finishingLeads, partnerTypes, isAr]);

    const recent = useMemo(
        () => [...finishingLeads].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6),
        [finishingLeads]
    );

    if (leadsQuery.isLoading) {
        return (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 animate-pulse">
                {BUCKET_ORDER.map((b) => <div key={b} className="h-24 bg-gray-200 dark:bg-gray-800 rounded-lg" />)}
            </div>
        );
    }

    if (leadsQuery.isError) {
        return (
            <div className="p-6 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">
                {L('تعذّر تحميل طلبات التشطيب. حدّث الصفحة أو جرّب بعد قليل.', 'Could not load finishing requests. Refresh or try again shortly.')}
            </div>
        );
    }

    const LeadRow: React.FC<{ lead: (typeof finishingLeads)[number]; note?: string }> = ({ lead, note }) => {
        const pid = getLeadPartnerId(lead);
        return (
            <Link
                to={`/admin/platform-finishing/requests/${lead.id}`}
                className="flex items-center justify-between gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 border border-transparent hover:border-gray-200 dark:hover:border-gray-700 transition-colors"
            >
                <div className="min-w-0">
                    <p className="font-semibold text-gray-900 dark:text-white truncate">{lead.serviceTitle || L('طلب تشطيب', 'Finishing request')}</p>
                    <p className="text-xs text-gray-500 truncate">
                        {lead.customerName} · {pid ? partnerNames.get(pid) || L('شريك', 'Partner') : <span className="text-red-600">{L('بدون شركة', 'No company')}</span>}
                        {' · '}
                        {formatDisplayDate(lead.createdAt, language)}
                    </p>
                    {note && <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">{note}</p>}
                </div>
                <StatusBadge status={lead.status} />
            </Link>
        );
    };

    return (
        <div className="space-y-6 animate-fadeIn">
            <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">{L('نظرة عامة على التشطيب', 'Finishing overview')}</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    {L(
                        'كل طلبات التشطيب بتروح للشركة أو المهندس اللي العميل اختاره، ودورك هنا المتابعة والتأكد إن مفيش طلب واقف.',
                        'Each request goes to the company or engineer the client chose; this page is for oversight so nothing stalls.'
                    )}
                </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {BUCKET_ORDER.map((b) => (
                    <Link key={b} to={`/admin/platform-finishing/requests?bucket=${b}`}>
                        <Card className={`border-t-4 ${BUCKET_TONE[b]} hover:shadow-md transition-shadow h-full`}>
                            <CardContent className="p-4">
                                <p className="text-xs text-gray-500">{isAr ? FINISHING_BUCKET_LABELS[b].ar : FINISHING_BUCKET_LABELS[b].en}</p>
                                <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{stats.byBucket[b]}</p>
                            </CardContent>
                        </Card>
                    </Link>
                ))}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Link to="/admin/platform-finishing/quotes">
                    <Card className="hover:shadow-md transition-shadow h-full"><CardContent className="p-4">
                        <p className="text-xs text-gray-500">{L('عروض أسعار مستنية رد العميل', 'Quotes awaiting the client')}</p>
                        <p className="text-2xl font-bold mt-1">{openQuotes}<span className="text-sm text-gray-400 font-normal"> / {quotes.length}</span></p>
                    </CardContent></Card>
                </Link>
                <Link to="/admin/platform-finishing/services?status=pending">
                    <Card className={`h-full hover:shadow-md transition-shadow ${pendingServices > 0 ? 'ring-2 ring-amber-400' : ''}`}><CardContent className="p-4">
                        <p className="text-xs text-gray-500">{L('خدمات مستنية موافقتك', 'Services awaiting approval')}</p>
                        <p className="text-2xl font-bold mt-1">{pendingServices}</p>
                    </CardContent></Card>
                </Link>
                <Link to="/admin/platform-finishing/services">
                    <Card className="hover:shadow-md transition-shadow h-full"><CardContent className="p-4">
                        <p className="text-xs text-gray-500">{L('خدمات معتمدة ظاهرة للعملاء', 'Approved services')}</p>
                        <p className="text-2xl font-bold mt-1">{approvedServices}</p>
                    </CardContent></Card>
                </Link>
                <Link to="/admin/partners?type=finishing">
                    <Card className="hover:shadow-md transition-shadow h-full"><CardContent className="p-4">
                        <p className="text-xs text-gray-500">{L('شركات ومهندسين تشطيب نشطين', 'Active finishing providers')}</p>
                        <p className="text-2xl font-bold mt-1">{finishingCompanies}</p>
                    </CardContent></Card>
                </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-base">{L('محتاجة متابعة منك', 'Needs your attention')}</CardTitle>
                        <span className="text-xs text-gray-500">
                            {L('بدون شركة، أو متحوّلة لجهة غلط، أو واقفة من غير رد', 'Unrouted, misrouted or stalled')}
                        </span>
                    </CardHeader>
                    <CardContent className="space-y-1">
                        {needsAttention.length === 0 ? (
                            <p className="text-sm text-gray-500 py-6 text-center">{L('مفيش طلبات واقفة. كله ماشي.', 'Nothing is stalled.')}</p>
                        ) : (
                            needsAttention.map((l) => (
                                <LeadRow
                                    key={l.id}
                                    lead={l}
                                    note={attentionNote(l) || undefined}
                                />
                            ))
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-base">{L('أحدث الطلبات', 'Latest requests')}</CardTitle>
                        <Link to="/admin/platform-finishing/requests" className="text-sm text-amber-600 hover:underline">{L('كل الطلبات', 'All requests')}</Link>
                    </CardHeader>
                    <CardContent className="space-y-1">
                        {recent.length === 0 ? (
                            <p className="text-sm text-gray-500 py-6 text-center">{L('لسه مفيش طلبات تشطيب في النطاق ده.', 'No finishing requests in this scope yet.')}</p>
                        ) : (
                            recent.map((l) => <LeadRow key={l.id} lead={l} />)
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default AdminFinishingDashboardPage;
