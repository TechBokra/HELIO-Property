
import React, { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import type { LeadStatus } from '../../types';
import { Role } from '../../types';
import { useQuery } from '@tanstack/react-query';
import { getAllLeads, updateLead } from '../../services/leads';
import { ArrowLeftIcon, ArrowRightIcon, CalendarIcon, CheckCircleIcon, ClipboardDocumentListIcon, UserPlusIcon, BuildingIcon, BanknotesIcon, PlusIcon } from '../ui/Icons';
import ConversationThread from '../shared/ConversationThread';
import { useLanguage } from '../shared/LanguageContext';
import { useToast } from '../shared/ToastContext';
import { getAllPartnersForAdmin } from '../../services/partners';
import { labelFor, LEAD_STATUS_LABELS } from '../../utils/finishingAdmin';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { useAuth } from '../auth/AuthContext';
import { StatusBadge } from '../ui/StatusBadge';
import DetailItem from '../shared/DetailItem';
import { 
    getQuotesByRequestId, 
    getFinishingRequestHistory, 
    recordFinishingRequestHistory,
    getProjectMilestones
} from '../../services/finishing';
import { FinishingQuoteComparison } from '../finishing/FinishingQuoteComparison';
import { FinishingRequestTimeline } from '../finishing/FinishingRequestTimeline';
import { SubmitFinishingQuoteModal } from '../finishing/SubmitFinishingQuoteModal';
import { FinishingMilestonesTracker } from '../finishing/FinishingMilestonesTracker';
import { resolvePropertyReferenceCode, resolveServiceReferenceCode } from '../../utils/propertyFormShared';

const AdminFinishingRequestDetailsPage: React.FC = () => {
    const { requestId } = useParams<{ requestId: string }>();
    const { language } = useLanguage();
    const { showToast } = useToast();
    const { currentUser } = useAuth();
    const isAr = language === 'ar';
    const L = (ar: string, en: string) => (isAr ? ar : en);
    const money = (n: number) => `${Number(n || 0).toLocaleString(isAr ? 'ar-EG' : 'en-EG')} ${L('ج.م', 'EGP')}`;
    const CONTACT_TIME: Record<string, [string, string]> = {
        morning: ['الصبح', 'Morning'], afternoon: ['بعد الضهر', 'Afternoon'], evening: ['بالليل', 'Evening'], anytime: ['أي وقت', 'Any time'],
    };
    const contactTimeLabel = (v?: string) => (v && CONTACT_TIME[v] ? L(CONTACT_TIME[v][0], CONTACT_TIME[v][1]) : v || '');
    
    const { data: allLeads, refetch: refetchLeads, isLoading } = useQuery({ queryKey: ['allLeads'], queryFn: getAllLeads });

    const lead = useMemo(() => (allLeads || []).find(l => l.id === requestId), [allLeads, requestId]);
    
    const [status, setStatus] = useState<LeadStatus>(lead?.status || 'new');
    const [assignedPartnerId, setAssignedPartnerId] = useState<string>(lead?.partnerId || lead?.assignedTo || '');
    const [isAddQuoteOpen, setIsAddQuoteOpen] = useState(false);

    // Only active finishing companies/engineers can take a finishing request.
    const { data: allPartners = [] } = useQuery({ queryKey: ['allPartnersAdmin'], queryFn: getAllPartnersForAdmin });
    const finishingPartners = useMemo(
        () => allPartners.filter((p) => p.type === 'finishing' && (p.status === 'active' || p.id === (lead?.assignedTo || lead?.partnerId))),
        [allPartners, lead]
    );
    const displayName = (p: any) => (isAr ? p?.nameAr || p?.name : p?.name || p?.nameAr);
    const partnerName = (id?: string) => (id ? displayName(allPartners.find((p) => p.id === id)) : undefined);

    const { data: quotes = [], refetch: refetchQuotes } = useQuery({
        queryKey: ['finishingQuotes', requestId],
        queryFn: () => getQuotesByRequestId(requestId!),
        enabled: !!requestId
    });

    const { data: history = [], refetch: refetchHistory } = useQuery({
        queryKey: ['finishingHistory', requestId],
        queryFn: () => getFinishingRequestHistory(requestId!),
        enabled: !!requestId
    });

    const { data: milestones = [], refetch: refetchMilestones } = useQuery({
        queryKey: ['finishingMilestones', requestId],
        queryFn: () => getProjectMilestones(requestId!),
        enabled: !!requestId
    });

    React.useEffect(() => {
        if (lead) {
            setStatus(lead.status);
            setAssignedPartnerId(lead.partnerId || lead.assignedTo || '');
        }
    }, [lead]);

    const handleUpdateStatus = async (newStatus: LeadStatus) => {
        if (lead) {
            const oldStatus = lead.status;
            await updateLead(lead.id, { status: newStatus });
            setStatus(newStatus);
            refetchLeads();
            await recordFinishingRequestHistory({
                requestId: lead.id,
                actionType: 'status_change',
                changedBy: currentUser?.name || L('إدارة المنصة', 'Platform admin'),
                oldValue: oldStatus,
                newValue: newStatus,
                note: L(`تحديث حالة الطلب إلى: ${labelFor(LEAD_STATUS_LABELS, newStatus, true)}`, `Status updated to ${labelFor(LEAD_STATUS_LABELS, newStatus, false)}`)
            });
            refetchHistory();
            showToast(L('تم تحديث حالة الطلب', 'Status updated'), 'success');
        }
    };

    const handleAssignPartner = async (newPartnerId: string) => {
        if (lead) {
            if (!newPartnerId) return;
            const assignedName = partnerName(newPartnerId) || L('شريك', 'Partner');

            await updateLead(lead.id, { 
                partnerId: newPartnerId,
                assignedTo: newPartnerId 
            });
            setAssignedPartnerId(newPartnerId);
            refetchLeads();

            await recordFinishingRequestHistory({
                requestId: lead.id,
                actionType: 'partner_assigned',
                changedBy: currentUser?.name || L('إدارة المنصة', 'Platform admin'),
                newValue: { partnerId: newPartnerId, partnerName: assignedName },
                note: L(`تم تحويل الطلب إلى: ${assignedName}`, `Request routed to: ${assignedName}`)
            });
            refetchHistory();
            showToast(language === 'ar' ? 'تم إسناد الطلب للشريك بنجاح' : 'Assigned partner updated successfully', 'success');
        }
    };

    if (isLoading) return <div className="p-8 text-center text-gray-500">{L('جاري تحميل الطلب…', 'Loading request…')}</div>;
    if (!lead) return (
        <div className="p-8 text-center space-y-3">
            <p className="text-red-600">{L('الطلب ده مش موجود أو خارج صلاحياتك.', 'Request not found or outside your access.')}</p>
            <Link to="/admin/platform-finishing/requests" className="text-amber-600 hover:underline">{L('رجوع لطلبات التشطيب', 'Back to finishing requests')}</Link>
        </div>
    );

    // Extract package info if available (it's usually passed in payload for booked services)
    const tierDetails = (lead as any).tierDetails;

    const canManage = currentUser?.role === Role.SUPER_ADMIN || currentUser?.role === Role.PLATFORM_FINISHING_MANAGER;

    return (
        <div className="max-w-6xl mx-auto animate-fadeIn">
             <div className="flex justify-between items-center mb-6">
                 <Link to="/admin/platform-finishing/requests" className="inline-flex items-center gap-2 text-amber-600 hover:underline">
                    {isAr ? <ArrowRightIcon className="w-5 h-5" /> : <ArrowLeftIcon className="w-5 h-5" />}
                    {L('رجوع لطلبات التشطيب', 'Back to finishing requests')}
                </Link>
                <StatusBadge status={status} className="px-3 py-1 text-sm" />
             </div>
            
            <div className="flex flex-wrap items-center gap-2 mb-2">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{lead.serviceTitle}</h1>
                {(lead.serviceId || lead.serviceReference) && (
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        {resolveServiceReferenceCode('finishing', lead.serviceId, lead.serviceReference)}
                    </span>
                )}
            </div>
            <p className="text-gray-500 mb-6 flex flex-wrap items-center gap-3 text-sm">
                <span>{L('رقم الطلب', 'Request')}: <span className="font-mono" dir="ltr">{lead.id.slice(0, 8).toUpperCase()}</span></span>
                <span>{L('اتقدّم', 'Submitted')}: {new Date(lead.createdAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-GB')}</span>
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    {/* Linked Property Card */}
                    {lead.propertyId && (
                        <Card className="border-l-4 border-l-blue-500 bg-blue-50/40 dark:bg-blue-900/10">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-base text-blue-700 dark:text-blue-300 flex items-center gap-2">
                                    <BuildingIcon className="w-5 h-5 text-blue-500" />
                                    {language === 'ar' ? 'العقار المرتبط بطلب التشطيب' : 'Associated Property Listing'}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200">
                                                {resolvePropertyReferenceCode(lead.propertyId, lead.propertyReference)}
                                            </span>
                                            <p className="font-bold text-gray-900 dark:text-white text-base">
                                                {lead.propertyTitle || lead.serviceTitle}
                                            </p>
                                        </div>
                                        <p className="text-xs text-gray-500 font-mono mt-1">
                                            {L('رقم العقار', 'Property')}: {lead.propertyId.slice(0, 8).toUpperCase()}
                                        </p>
                                    </div>
                                    <Link 
                                        to={`/properties/${lead.propertyId}`}
                                        className="px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-colors whitespace-nowrap"
                                    >
                                        {language === 'ar' ? 'عرض تفاصيل العقار ↗' : 'View Property ↗'}
                                    </Link>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Package Details Card - Highlights specific booking info */}
                    {tierDetails && (
                        <Card className="border-l-4 border-l-amber-500 bg-amber-50/30 dark:bg-amber-900/10">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-lg text-amber-600">{L('تفاصيل الباقة المختارة', 'Selected package')}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div className="p-3 bg-white dark:bg-gray-800 rounded border border-amber-100 dark:border-amber-800/30">
                                        <span className="text-xs text-gray-500 uppercase font-bold block mb-1">{L('نوع الوحدة', 'Unit type')}</span>
                                        <p className="font-semibold text-gray-900 dark:text-white">{tierDetails.unitType[language]}</p>
                                    </div>
                                    <div className="p-3 bg-white dark:bg-gray-800 rounded border border-amber-100 dark:border-amber-800/30">
                                        <span className="text-xs text-gray-500 uppercase font-bold block mb-1">{L('المساحة', 'Area')}</span>
                                        <p className="font-semibold text-gray-900 dark:text-white">{tierDetails.areaRange[language]}</p>
                                    </div>
                                    <div className="p-3 bg-white dark:bg-gray-800 rounded border border-amber-100 dark:border-amber-800/30">
                                        <span className="text-xs text-gray-500 uppercase font-bold block mb-1">{L('السعر التقديري', 'Estimated price')}</span>
                                        <p className="font-bold text-lg text-amber-600">{money(tierDetails.price)}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Multi-Quotes & Tendering Comparison */}
                    <div className="space-y-4 pt-2">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 p-4 rounded-xl border border-amber-200 dark:border-amber-800/40">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                    <BanknotesIcon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                                    {L('عروض الأسعار', 'Quotes')}
                                </h3>
                                <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                                    {L('مقارنة العروض اللي الشركات بعتتها: السعر والمدة والضمان.', 'Compare price, timeline and warranty across quotes.')}
                                </p>
                            </div>
                            {canManage && (
                                <Button 
                                    disabled={!assignedPartnerId}
                                    title={!assignedPartnerId ? L('حوّل الطلب لشركة الأول', 'Route the request to a company first') : undefined}
                                    onClick={() => setIsAddQuoteOpen(true)}
                                    className="bg-amber-600 hover:bg-amber-700 text-white text-xs flex items-center gap-1.5 shadow-sm"
                                >
                                    <PlusIcon className="w-4 h-4" />
                                    {L('تسجيل عرض سعر من الشركة', 'Record a company quote')}
                                </Button>
                            )}
                        </div>

                        <FinishingQuoteComparison 
                            requestId={lead.id}
                            propertyArea={(lead as any).propertyArea || (lead as any).area || (tierDetails ? 120 : undefined)}
                            quotes={quotes}
                            canAward={canManage}
                            onQuoteAction={() => {
                                refetchQuotes();
                                refetchHistory();
                                refetchLeads();
                            }}
                        />
                    </div>

                    {/* Project Execution Milestones & Payment Schedule */}
                    <div className="pt-2">
                        <FinishingMilestonesTracker
                            requestId={lead.id}
                            milestones={milestones}
                            canManage={canManage}
                            onMilestoneUpdated={() => {
                                refetchMilestones();
                                refetchHistory();
                            }}
                        />
                    </div>

                    <Card>
                        <CardHeader className="border-b border-gray-100 dark:border-gray-700 pb-3">
                            <CardTitle className="text-lg">{L('تفاصيل الطلب', 'Request details')}</CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                            <DetailItem label={L('الخدمة المطلوبة', 'Service')} value={lead.serviceTitle || '—'} />
                            <DetailItem label={L('الشركة / المهندس', 'Company / engineer')} value={partnerName(lead.assignedTo || lead.partnerId) || L('لسه ماتحولش لشركة', 'Not routed yet')} />
                            {(lead as any).propertyArea && <DetailItem label={L('المساحة', 'Area')} value={`${(lead as any).propertyArea} ${L('م²', 'm²')}`} />}
                            {(lead as any).estimatedCost && <DetailItem label={L('الميزانية المتوقعة', 'Expected budget')} value={money((lead as any).estimatedCost)} />}
                            {lead.categoryName && <DetailItem label={L('الفئة', 'Category')} value={lead.categoryName} />}
                            {lead.contactTime && <DetailItem label={L('وقت التواصل المفضل', 'Preferred contact time')} value={contactTimeLabel(lead.contactTime)} />}
                            {lead.customerNotes && <div className="sm:col-span-2"><DetailItem label={L('ملاحظات العميل', 'Client notes')} value={lead.customerNotes} /></div>}
                        </CardContent>
                    </Card>

                    {/* Timeline & Audit History */}
                    <FinishingRequestTimeline history={history} />

                    <Card>
                         <CardHeader className="border-b border-gray-100 dark:border-gray-700 pb-3 bg-gray-50 dark:bg-gray-800">
                            <CardTitle className="text-lg">{L('المحادثة والملاحظات', 'Conversation & notes')}</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <ConversationThread lead={lead} onMessageSent={refetchLeads} requestId={lead.id} />
                        </CardContent>
                    </Card>
                </div>

                <div className="lg:col-span-1 space-y-6">
                     <Card>
                        <CardHeader className="border-b border-gray-100 dark:border-gray-700 pb-3">
                             <CardTitle className="text-lg flex items-center gap-2">
                                <UserPlusIcon className="w-5 h-5 text-amber-500"/> {L('بيانات العميل', 'Client')}
                             </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4 space-y-3 text-sm">
                            <DetailItem label={L('الاسم', 'Name')} value={lead.customerName} />
                            <DetailItem label={L('الموبايل', 'Phone')} value={<a href={`tel:${lead.customerPhone}`} dir="ltr" className="font-mono hover:text-amber-600">{lead.customerPhone}</a>} />
                            {lead.customerEmail && <DetailItem label={L('الإيميل', 'Email')} value={lead.customerEmail} />}
                            {lead.contactTime && <DetailItem label={L('وقت التواصل المفضل', 'Preferred time')} value={contactTimeLabel(lead.contactTime)} />}
                        </CardContent>
                    </Card>

                    {canManage && (
                        <Card className="border-t-4 border-t-amber-500">
                            <CardHeader className="pb-2 border-b border-gray-100 dark:border-gray-700">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <UserPlusIcon className="w-5 h-5 text-amber-500"/>
                                    {L('الشركة المسؤولة عن الطلب', 'Assigned company')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-3">
                                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400">
                                    {L('الشركة / المهندس', 'Company / engineer')}
                                </label>
                                <select
                                    value={assignedPartnerId}
                                    onChange={e => handleAssignPartner(e.target.value)}
                                    className="w-full p-2.5 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                                >
                                    <option value="" disabled>{L('اختار شركة أو مهندس', 'Choose a company or engineer')}</option>
                                    {finishingPartners.map(p => (
                                        <option key={p.id} value={p.id}>{displayName(p)}</option>
                                    ))}
                                </select>
                                <p className="text-[11px] text-gray-500 leading-normal">
                                    {L('غيّر الشركة بس لو العميل طلب كده أو الشركة اعتذرت. الطلب والمحادثة بيروحوا لحساب الشركة الجديدة.', 'Change only if the client asks or the company declines. The request and conversation move to the new company.')}
                                </p>
                            </CardContent>
                        </Card>
                    )}

                    {canManage && (
                        <Card className="border-t-4 border-t-blue-500 sticky top-6">
                            <CardHeader className="pb-3">
                                <CardTitle>{L('حالة الطلب', 'Request status')}</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{L('غيّر الحالة', 'Change status')}</label>
                                <select 
                                    value={status} 
                                    onChange={e => handleUpdateStatus(e.target.value as LeadStatus)} 
                                    className="w-full p-2.5 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                >
                                    {Object.keys(LEAD_STATUS_LABELS).map((key) => (
                                        <option key={key} value={key}>{labelFor(LEAD_STATUS_LABELS, key, isAr)}</option>
                                    ))}
                                </select>
                                
                                <div className="pt-4 space-y-2 border-t border-gray-100 dark:border-gray-700">
                                    {status === 'new' && (
                                        <Button onClick={() => handleUpdateStatus('contacted')} className="w-full" variant="secondary">
                                            {L('تم التواصل مع العميل', 'Mark contacted')}
                                        </Button>
                                    )}
                                    {status === 'contacted' && (
                                         <Button onClick={() => handleUpdateStatus('site-visit')} className="w-full bg-teal-600 hover:bg-teal-700 text-white">
                                            <CalendarIcon className="w-4 h-4 me-2"/> {L('اتحددت معاينة', 'Site visit scheduled')}
                                        </Button>
                                    )}
                                    {(status === 'site-visit' || status === 'contacted') && (
                                         <Button onClick={() => handleUpdateStatus('quoted')} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white">
                                            <ClipboardDocumentListIcon className="w-4 h-4 me-2"/> {L('اتبعت عرض سعر', 'Quote sent')}
                                        </Button>
                                    )}
                                    {status === 'quoted' && (
                                         <Button onClick={() => handleUpdateStatus('in-progress')} className="w-full bg-purple-600 hover:bg-purple-700 text-white">
                                            {L('بدأ التنفيذ', 'Execution started')}
                                        </Button>
                                    )}
                                     {status === 'in-progress' && (
                                         <Button onClick={() => handleUpdateStatus('completed')} className="w-full bg-green-600 hover:bg-green-700 text-white">
                                            <CheckCircleIcon className="w-4 h-4 me-2"/> {L('اكتمل التنفيذ', 'Mark complete')}
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>

            {isAddQuoteOpen && (
                <SubmitFinishingQuoteModal
                    isOpen={isAddQuoteOpen}
                    onClose={() => setIsAddQuoteOpen(false)}
                    requestId={lead.id}
                    partnerId={assignedPartnerId}
                    partnerName={partnerName(assignedPartnerId) || ''}
                    propertyArea={(lead as any).propertyArea || (lead as any).area || 120}
                    onSuccess={() => {
                        refetchQuotes();
                        refetchHistory();
                        refetchLeads();
                    }}
                />
            )}
        </div>
    );
};

export default AdminFinishingRequestDetailsPage;
