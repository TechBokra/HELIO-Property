
import React, { useState, useMemo } from 'react';
import { at } from '../../../utils/adminText';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getRequestById, updateRequest, addMessageToLead } from '../../../services/requests';
import { getAllPartnersForAdmin, addPartner } from '../../../services/partners';
import { approvePropertyListingRequest } from '../../../services/propertyRequests';
import { invalidateAllPropertyQueries } from '../../../utils/queryInvalidation';
import { resolvePropertyReferenceCode } from '../../../utils/propertyFormShared';
import { useLanguage } from '../../shared/LanguageContext';
import { useToast } from '../../shared/ToastContext';
import { useAuth } from '../../auth/AuthContext';
import { RequestType, Property, RequestStatus, Role, LeadStatus } from '../../../types';
import DetailItem from '../../shared/DetailItem';
import { ArrowLeftIcon, CheckCircleIcon, UserPlusIcon, BuildingIcon } from '../../ui/Icons';
import { Button } from '../../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import ConversationThread from '../../shared/ConversationThread';
import RequestPayloadViewer from './RequestPayloadViewer';

const AdminRequestDetailsPage: React.FC = () => {
    const { requestId } = useParams<{ requestId: string }>();
    const { language, t } = useLanguage();
    const t_admin = t.adminDashboard.adminRequests;
    const { showToast } = useToast();
    const { currentUser } = useAuth();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: request, isLoading } = useQuery({ 
        queryKey: ['request', requestId], 
        queryFn: () => getRequestById(requestId!),
        enabled: !!requestId,
    });
    
    const { data: partners } = useQuery({ queryKey: ['allPartnersAdmin'], queryFn: getAllPartnersForAdmin });
    const managers = useMemo(() => (partners || []).filter(p => p.role.includes('_manager') || p.role === Role.SUPER_ADMIN), [partners]);

    const [actionStatus, setActionStatus] = useState<RequestStatus | LeadStatus>('pending');
    const [actionAssignee, setActionAssignee] = useState<string>('');
    const [actionNote, setActionNote] = useState<string>('');

    React.useEffect(() => {
        if (request) {
            if (request.type === RequestType.LEAD) {
                 setActionStatus((request.payload as any).status);
            } else {
                 setActionStatus(request.status);
            }
            setActionAssignee(request.assignedTo || '');
        }
    }, [request]);

    const statusOptions = useMemo(() => {
        if (!request) return [];
        if (request.type === RequestType.LEAD) {
            return Object.entries(t.dashboard.leadStatus).map(([key, value]) => ({ key, value }));
        }
        return Object.entries(t_admin.requestStatus).map(([key, value]) => ({ key, value }));
    }, [request, t, t_admin]);

    const updateMutation = useMutation({
        mutationFn: async () => {
            if (!request || !currentUser) return;
            
            const updates: any = { assignedTo: actionAssignee };
            let statusToSave = actionStatus;
            
            if (request.type === RequestType.LEAD) {
                 updates.payload = { ...(request.payload as any), status: actionStatus };
                 // Map generic lead statuses to request statuses for consistency
                 if (['contacted', 'quoted', 'site-visit'].includes(actionStatus as string)) statusToSave = 'in-progress';
                 if (actionStatus === 'completed') statusToSave = 'closed';
                 if (actionStatus === 'cancelled') statusToSave = 'rejected';
                 if (actionStatus === 'new') statusToSave = 'new';
            }
            
            updates.status = statusToSave;

            if (actionNote.trim()) {
                const senderType = currentUser.role === Role.SUPER_ADMIN || currentUser.role.includes('_manager') ? 'admin' : 'partner';
                try {
                     await addMessageToLead(request.id, {
                        sender: senderType,
                        senderId: currentUser.id,
                        type: 'note',
                        content: actionNote
                    });
                } catch (e) {
                    console.log("Note added to request log (simulated):", actionNote);
                }
            }
            await updateRequest(request.id, updates);
        },
        onSuccess: () => {
            showToast(at('Request updated successfully'), 'success');
            setActionNote('');
            queryClient.invalidateQueries({ queryKey: ['request', requestId] });
            queryClient.invalidateQueries({ queryKey: ['allRequests'] });
        },
        onError: () => showToast(at('Failed to update request'), 'error')
    });
    
    const approvalMutation = useMutation({
        mutationFn: async (action: 'approved' | 'rejected') => {
            if (!request) return;
            if (action === 'approved') {
                if (request.type === RequestType.PARTNER_APPLICATION) {
                    await addPartner(request.payload as any);
                } else if (request.type === RequestType.PROPERTY_LISTING_REQUEST) {
                    const result = await approvePropertyListingRequest(request.id, {
                        assigneeId: actionAssignee || undefined,
                        actorId: currentUser?.id,
                        partners: partners || [],
                    });
                    return { action, property: result.property, alreadyExisted: result.alreadyExisted };
                }
            }
            await updateRequest(request.id, { status: action });
            return { action };
        },
        onSuccess: (res, action) => {
             queryClient.invalidateQueries({ queryKey: ['request', requestId] });
             queryClient.invalidateQueries({ queryKey: ['propertyRequests'] });
             queryClient.invalidateQueries({ queryKey: ['allRequests'] });
             queryClient.invalidateQueries({ queryKey: ['unifiedRequests'] });
             if (res && 'property' in res && res.property) {
                 invalidateAllPropertyQueries(queryClient, {
                     propertyId: res.property.id,
                     partnerId: res.property.partnerId,
                     projectId: res.property.projectId,
                 });
                 showToast(
                     res.alreadyExisted
                         ? (language === 'ar' ? 'تم استكمال ربط المسودة الموجودة دون تكرار.' : 'Linked existing draft property safely.')
                         : res.property.listingStatus === 'active'
                             ? (language === 'ar' ? 'تم اعتماد الطلب ونشر العقار في «عقارات الملاك».' : 'Request approved; the listing was published under Owner listings.')
                             : (language === 'ar' ? 'تم اعتماد الطلب وإنشاء مسودة عقار مرتبطة.' : 'Request approved and linked draft property created.'),
                     'success'
                 );
                 return;
             }
             showToast(`Request ${action}.`, 'success');
        },
        onError: (error: any) => {
            console.error("Approval error:", error);
            showToast(error.message || 'Action failed. Please try again.', 'error');
        }
    });

    if (isLoading) return <div>{at('Loading request...')}</div>;
    if (!request) return <div>{at('Request not found.')}</div>;
    
    const showApprovalActions = ['new', 'pending', 'reviewed'].includes(request.status) && (request.type === RequestType.PARTNER_APPLICATION || request.type === RequestType.PROPERTY_LISTING_REQUEST);

    return (
        <div className="max-w-6xl mx-auto animate-fadeIn">
            <Link to="/admin/requests" className="inline-flex items-center gap-2 text-amber-600 hover:underline mb-4">
                <ArrowLeftIcon className="w-5 h-5" />
                {at('Back to All Requests')}
            </Link>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* LEFT COLUMN: INFO */}
                <div className="lg:col-span-2 space-y-6">
                    <Card>
                         <CardHeader>
                             <div className="flex flex-wrap justify-between items-center gap-3">
                                 <CardTitle>{at('Request Details')}</CardTitle>
                                 <div className="flex items-center gap-2">
                                     {(request.payload as any)?.createdPropertyId && (
                                         <Link
                                             to={`/admin/properties/edit/${(request.payload as any).createdPropertyId}`}
                                             className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 transition-colors"
                                         >
                                             {language === 'ar'
                                                 ? `المسودة المرتبطة (${resolvePropertyReferenceCode((request.payload as any).createdPropertyId, (request.payload as any).createdPropertyReference)})`
                                                 : `Linked Draft (${resolvePropertyReferenceCode((request.payload as any).createdPropertyId, (request.payload as any).createdPropertyReference)})`}
                                         </Link>
                                     )}
                                     <span className="px-3 py-1 rounded-full text-xs font-bold bg-gray-100 dark:bg-gray-700 capitalize">
                                         {request.type.replace(/_/g, ' ')}
                                     </span>
                                 </div>
                             </div>
                         </CardHeader>
                        <CardContent className="space-y-6">
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                 <div>
                                     <h4 className="text-sm font-medium text-gray-500 uppercase mb-2">{at('Requester')}</h4>
                                     <p className="font-bold text-lg">{request.requesterInfo.name}</p>
                                     <p className="text-gray-600">{request.requesterInfo.phone}</p>
                                     <p className="text-gray-600">{request.requesterInfo.email}</p>
                                 </div>
                                 <div>
                                     <h4 className="text-sm font-medium text-gray-500 uppercase mb-2">{at('Metadata')}</h4>
                                     <DetailItem label={at('Created')} value={new Date(request.createdAt).toLocaleString()} />
                                     <DetailItem label={at('Request ID')} value={request.id} />
                                 </div>
                             </div>
                             
                             <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                                 <h4 className="text-sm font-medium text-gray-500 uppercase mb-4">{at('Payload Data')}</h4>
                                 <RequestPayloadViewer request={request} />
                             </div>
                             
                             {/* Approval Actions */}
                             {showApprovalActions && (
                                 <div className="border-t border-gray-200 dark:border-gray-700 pt-6 flex gap-4">
                                     <Button 
                                        onClick={() => approvalMutation.mutate('approved')} 
                                        isLoading={approvalMutation.isPending} 
                                        className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white"
                                     >
                                         {request.type === RequestType.PARTNER_APPLICATION ? <UserPlusIcon className="w-4 h-4" /> : <BuildingIcon className="w-4 h-4" />}
                                         Approve & Create {request.type === RequestType.PARTNER_APPLICATION ? 'Partner' : 'Listing'}
                                     </Button>
                                     <Button 
                                        onClick={() => approvalMutation.mutate('rejected')} 
                                        isLoading={approvalMutation.isPending} 
                                        variant="danger"
                                     >
                                         {at('Reject Request')}
                                     </Button>
                                 </div>
                             )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader><CardTitle>{at('Conversation & History')}</CardTitle></CardHeader>
                        <CardContent>
                             <ConversationThread 
                                lead={request.type === RequestType.LEAD ? (request.payload as any) : { messages: (request.payload as any).messages || [] } } 
                                requestId={request.id} 
                                onMessageSent={() => queryClient.invalidateQueries({ queryKey: ['request', requestId] })} 
                            />
                        </CardContent>
                    </Card>
                </div>

                {/* RIGHT COLUMN: MANAGEMENT PANEL */}
                <div className="lg:col-span-1 space-y-6">
                    <Card className="border-t-4 border-t-amber-500 sticky top-24">
                        <CardHeader><CardTitle>{at('Management Panel')}</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">{at('Status')}</label>
                                <Select value={actionStatus as string} onChange={(e) => setActionStatus(e.target.value as any)}>
                                    {statusOptions.map(opt => (
                                        <option key={opt.key} value={opt.key}>{opt.value as string}</option>
                                    ))}
                                </Select>
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">{at('Assignee')}</label>
                                <Select value={actionAssignee} onChange={(e) => setActionAssignee(e.target.value)}>
                                    <option value="">{at('Unassigned')}</option>
                                    {managers.map(m => (
                                        <option key={m.id} value={m.id}>{language === 'ar' ? m.nameAr : m.name}</option>
                                    ))}
                                </Select>
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">{at('Internal Note')}</label>
                                <Textarea 
                                    value={actionNote} 
                                    onChange={(e) => setActionNote(e.target.value)} 
                                    rows={3} 
                                    placeholder={at('Reason for change...')}
                                />
                            </div>
                            
                            <Button onClick={() => updateMutation.mutate()} isLoading={updateMutation.isPending} className="w-full flex justify-center gap-2">
                                <CheckCircleIcon className="w-5 h-5" />
                                {at('Update Request')}
                            </Button>
                        </CardContent>
                    </Card>
                </div>
            </div>

        </div>
    );
};

export default AdminRequestDetailsPage;