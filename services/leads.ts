import { supabase } from '../lib/supabase';
import { Role } from '../types';
import type { Lead, LeadMessage, LeadStatus } from '../types';
import { addNotification } from './notifications';
import { getAttribution } from '../utils/attribution';
import { evaluateRoutingRules } from './routingRules';
import { resolveEligibleManager } from './requests';
import { resolvePropertyReferenceCode, resolveServiceReferenceCode } from '../utils/propertyFormShared';

const normalizeLeadStatus = (rawStatus: any): LeadStatus => {
    if (rawStatus === 'in_progress') return 'in-progress';
    if (rawStatus === 'won') return 'completed';
    return (rawStatus || 'new') as LeadStatus;
};

const mapLeadFromDb = (row: any, messages: any[] = []): Lead => {
    const payload = row.payload || {};
    const rawArea = payload.propertyArea ?? payload.unitArea;
    const normalizedArea = (rawArea !== undefined && rawArea !== null && rawArea !== '') 
        ? (typeof rawArea === 'number' ? rawArea : (!isNaN(Number(rawArea)) ? Number(rawArea) : rawArea))
        : undefined;

    const resolvedServiceId = payload.serviceId || undefined;
    const resolvedWorkItemId = payload.workItemId || undefined;
    const resolvedServiceRef = resolvedServiceId
        ? resolveServiceReferenceCode('finishing', resolvedServiceId, payload.serviceReference)
        : (payload.serviceReference || undefined);
    const resolvedWorkItemRef = resolvedWorkItemId
        ? resolveServiceReferenceCode('decoration', resolvedWorkItemId, payload.workItemReference)
        : (payload.workItemReference || undefined);

    return {
        id: row.id,
        requestChannel: payload.requestChannel,
        providerName: payload.providerName,
        cityId: row.city_id || payload.cityId || 'heliopolis',
        partnerId: payload.partnerId || row.assigned_to,
        partnerName: payload.partnerName,
        managerId: payload.managerId,
        propertyId: payload.propertyId,
        propertyReference: payload.propertyReference || (payload.propertyId ? resolvePropertyReferenceCode(payload.propertyId) : undefined),
        propertyTitle: payload.propertyTitle,
        propertyArea: normalizedArea,
        serviceId: resolvedServiceId,
        serviceReference: resolvedServiceRef,
        tierId: payload.tierId,
        workItemId: resolvedWorkItemId,
        workItemTitle: payload.workItemTitle,
        workItemReference: resolvedWorkItemRef,
        workItemImage: payload.workItemImage || payload.referenceImage,
        workItemPrice: payload.workItemPrice !== undefined ? Number(payload.workItemPrice) : undefined,
        categoryId: payload.categoryId,
        categoryName: payload.categoryName || payload.itemCategory,
        tierDetails: payload.tierDetails,
        pricingModel: payload.pricingModel,
        estimatedCost: payload.estimatedCost,
        serviceType: payload.serviceType || 'general',
        customerName: row.requester_name || payload.customerName || 'Anonymous',
        customerPhone: row.requester_phone || payload.customerPhone || '',
        contactTime: payload.contactTime,
        serviceTitle: payload.serviceTitle || 'Inquiry',
        customerNotes: payload.customerNotes,
        status: normalizeLeadStatus(row.status || payload.status),
        designStage: payload.designStage,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        assignedTo: row.assigned_to,
        messages: messages.map(msg => ({
            id: msg.id,
            sender: msg.sender,
            senderId: msg.sender_id,
            type: msg.type,
            content: msg.content,
            timestamp: msg.created_at
        })),
        referenceImage: payload.referenceImage,
        itemCategory: payload.itemCategory,
        dimensions: payload.dimensions,
        source: payload.source || 'inquiry_form',
        utmSource: payload.utmSource || payload.utm_source,
        utmCampaign: payload.utmCampaign || payload.utm_campaign,
        utmMedium: payload.utmMedium || payload.utm_medium,
        utmTerm: payload.utmTerm || payload.utm_term,
        utmContent: payload.utmContent || payload.utm_content,
        referrer: payload.referrer || payload.referral,
        landingPage: payload.landingPage || payload.landing_page,
        pageOrigin: payload.pageOrigin || payload.page_origin,
        leadQuality: payload.leadQuality || (row.status === 'completed' ? 'won' : row.status === 'site-visit' ? 'viewing' : row.status === 'contacted' ? 'contacted' : 'new'),
    };
};

export const getAllLeads = async (): Promise<Lead[]> => {
    const { data: leadsData, error: leadsError } = await supabase
        .from('requests')
        .select('*')
        .eq('type', 'LEAD')
        .order('created_at', { ascending: false });

    if (leadsError) {
        console.error('Authoritative Supabase error querying leads:', leadsError.message);
        throw leadsError;
    }

    if (!leadsData || leadsData.length === 0) {
        return [];
    }

    // Messages for all leads, fetched in chunks so the id list never makes the URL too long.
    const leadIds = leadsData.map(l => l.id);
    const CHUNK = 80;
    const chunks: string[][] = [];
    for (let i = 0; i < leadIds.length; i += CHUNK) chunks.push(leadIds.slice(i, i + CHUNK));
    const results = await Promise.all(
        chunks.map((ids) =>
            supabase.from('request_messages').select('*').in('request_id', ids).order('created_at', { ascending: true })
        )
    );
    const messagesByLead = new Map<string, any[]>();
    results.forEach(({ data: msgs, error: msgsError }) => {
        if (msgsError || !msgs) return;
        msgs.forEach((m: any) => {
            const list = messagesByLead.get(m.request_id);
            if (list) list.push(m);
            else messagesByLead.set(m.request_id, [m]);
        });
    });

    return leadsData.map(lead => mapLeadFromDb(lead, messagesByLead.get(lead.id) || []));
};

const isValidUUID = (id?: string): boolean => {
    if (!id) return false;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
};

export const getLeadsByPartnerId = async (partnerId: string): Promise<Lead[]> => {
    if (!partnerId) return [];

    const isUuid = isValidUUID(partnerId);
    let query = supabase.from('requests').select('*').eq('type', 'LEAD');
    
    if (isUuid) {
        query = query.or(`assigned_to.eq.${partnerId},payload->>partnerId.eq.${partnerId}`);
    } else {
        query = query.filter('payload->>partnerId', 'eq', partnerId);
    }

    const { data: leadsData, error } = await query.order('created_at', { ascending: false });
    if (error) {
        console.error('Authoritative error querying leads by partnerId:', error.message);
        throw error;
    }

    return (leadsData || []).map(lead => mapLeadFromDb(lead, []));
};

export const getLeadById = async (leadId: string, viewerRole?: string): Promise<Lead | undefined> => {
    const { data: leadData, error } = await supabase
        .from('requests')
        .select('*')
        .eq('id', leadId)
        .maybeSingle();

    if (error || !leadData) {
        return undefined;
    }

    let query = supabase
        .from('request_messages')
        .select('*')
        .eq('request_id', leadId);

    const isInternalStaff = viewerRole === Role.SUPER_ADMIN || 
        String(viewerRole || '').toLowerCase().includes('manager') || 
        String(viewerRole || '').toLowerCase() === 'admin';

    // Security Hardening (Phase 2A Closure): Fail safe.
    // When viewerRole is omitted, undefined, or belongs to a customer/partner, explicitly filter to partner-visible 'message' type.
    // Internal operational notes ('note') are only accessible to verified internal staff.
    if (!isInternalStaff) {
        query = query.eq('type', 'message');
    }

    const { data: messages, error: msgsError } = await query
        .order('created_at', { ascending: true });

    if (msgsError) {
        console.error('Authoritative error fetching messages for lead:', msgsError.message);
        throw msgsError;
    }

    return mapLeadFromDb(leadData, messages || []);
};

/**
 * Partner-facing message query: explicitly filters to legitimate partner-visible message type
 */
export const getLeadMessagesForPartner = async (leadId: string): Promise<LeadMessage[]> => {
    const { data, error } = await supabase
        .from('request_messages')
        .select('*')
        .eq('request_id', leadId)
        .eq('type', 'message')
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Authoritative error querying partner messages:', error.message);
        throw error;
    }

    return (data || []).map((msg: any) => ({
        id: msg.id,
        sender: msg.sender,
        senderId: msg.sender_id,
        type: msg.type,
        content: msg.content,
        timestamp: msg.created_at
    }));
};

export const addLead = async (leadData: Omit<Lead, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'messages'>): Promise<Lead> => {
    // P1.2: Evaluate Automated Routing Rules if routed partner is not explicitly set
    let routedPartner = leadData.partnerId || leadData.assignedTo || leadData.managerId;
    
    // Enrich with marketing attribution
    const currentAttribution = getAttribution({
        source: leadData.source,
        propertyId: leadData.propertyId,
        pageOrigin: leadData.pageOrigin,
    });

    const resolvedPropertyReference =
        leadData.propertyReference ||
        (leadData.propertyId ? resolvePropertyReferenceCode(leadData.propertyId) : undefined);
    const resolvedServiceReference =
        leadData.serviceReference ||
        (leadData.serviceId ? resolveServiceReferenceCode('finishing', leadData.serviceId) : undefined);
    const resolvedWorkItemReference =
        leadData.workItemReference ||
        (leadData.workItemId ? resolveServiceReferenceCode('decoration', leadData.workItemId) : undefined);

    const payloadObj: any = {
        cityId: (leadData as any).cityId || 'heliopolis',
        serviceType: leadData.serviceType || 'property',
        serviceTitle: leadData.serviceTitle,
        contactTime: leadData.contactTime,
        customerNotes: leadData.customerNotes,
        partnerId: routedPartner,
        partnerName: leadData.partnerName,
        managerId: leadData.managerId,
        propertyId: leadData.propertyId,
        propertyReference: resolvedPropertyReference,
        propertyTitle: leadData.propertyTitle,
        propertyArea: (leadData as any).propertyArea ?? (leadData as any).unitArea,
        serviceId: leadData.serviceId,
        serviceReference: resolvedServiceReference,
        tierId: leadData.tierId,
        workItemId: leadData.workItemId,
        workItemTitle: leadData.workItemTitle,
        workItemReference: resolvedWorkItemReference,
        workItemImage: leadData.workItemImage || leadData.referenceImage,
        workItemPrice: leadData.workItemPrice,
        categoryId: leadData.categoryId,
        categoryName: leadData.categoryName || leadData.itemCategory,
        tierDetails: (leadData as any).tierDetails,
        pricingModel: (leadData as any).pricingModel,
        estimatedCost: (leadData as any).estimatedCost,
        referenceImage: leadData.referenceImage || leadData.workItemImage,
        itemCategory: leadData.itemCategory || leadData.categoryName,
        dimensions: leadData.dimensions,
        source: leadData.source || currentAttribution.source || 'inquiry_form',
        utmSource: leadData.utmSource || currentAttribution.utmSource,
        utmCampaign: leadData.utmCampaign || currentAttribution.utmCampaign,
        utmMedium: leadData.utmMedium || currentAttribution.utmMedium,
        utmTerm: leadData.utmTerm || currentAttribution.utmTerm,
        utmContent: leadData.utmContent || currentAttribution.utmContent,
        referrer: leadData.referrer || currentAttribution.referrer,
        landingPage: leadData.landingPage || currentAttribution.landingPage,
        pageOrigin: leadData.pageOrigin || currentAttribution.pageOrigin,
        leadQuality: leadData.leadQuality || 'new',
    };

    // If partner not explicitly resolved, evaluate active routing rules
    if (!routedPartner || !isValidUUID(routedPartner)) {
        const matchedAssignee = await evaluateRoutingRules({
            type: 'LEAD',
            payload: payloadObj,
            requesterInfo: { name: leadData.customerName, phone: leadData.customerPhone }
        });
        if (matchedAssignee) {
            routedPartner = matchedAssignee;
        }
    }

    // Dynamic database-backed manager resolution (Section 9)
    if (!routedPartner || !isValidUUID(routedPartner)) {
        routedPartner = await resolveEligibleManager(leadData.serviceType || 'general') || undefined;
    }

    const dbAssignedTo = isValidUUID(routedPartner) ? routedPartner : null;
    payloadObj.partnerId = routedPartner;

    // Derive authoritative authenticated customer identity
    const { data: { session } } = await supabase.auth.getSession();
    const authUser = session?.user;
    const customerId = authUser?.id || (leadData.customerId && isValidUUID(leadData.customerId) ? leadData.customerId : null);
    const authoritativeEmail = authUser?.email || leadData.customerEmail || null;

    payloadObj.requesterInfo = {
        name: leadData.customerName,
        phone: leadData.customerPhone,
        email: authoritativeEmail || undefined,
        customerId: customerId || undefined
    };

    const leadId = (typeof crypto !== 'undefined' && crypto.randomUUID) 
        ? crypto.randomUUID() 
        : `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, '0')}`;

    const dbPayload: any = {
        id: leadId,
        city_id: payloadObj.cityId,
        type: 'LEAD',
        status: 'new',
        customer_id: customerId,
        requester_name: leadData.customerName,
        requester_phone: leadData.customerPhone,
        requester_email: authoritativeEmail,
        assigned_to: dbAssignedTo,
        payload: payloadObj,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    };

    // Authoritative Database Insert
    const { error: insertError } = await supabase
        .from('requests')
        .insert(dbPayload);

    if (insertError) {
        console.error('Authoritative error during lead insert into Supabase:', insertError);
        throw new Error(`Failed to create lead in database: ${insertError.message}`);
    }

    const lead: Lead = {
        id: leadId,
        cityId: dbPayload.city_id,
        partnerId: dbAssignedTo || routedPartner || '',
        partnerName: leadData.partnerName,
        managerId: leadData.managerId,
        propertyId: leadData.propertyId,
        propertyReference: resolvedPropertyReference,
        propertyTitle: leadData.propertyTitle,
        propertyArea: (leadData as any).propertyArea ?? (leadData as any).unitArea,
        serviceId: leadData.serviceId,
        serviceReference: resolvedServiceReference,
        tierId: leadData.tierId,
        workItemId: leadData.workItemId,
        workItemTitle: leadData.workItemTitle,
        workItemReference: resolvedWorkItemReference,
        workItemImage: leadData.workItemImage || leadData.referenceImage,
        workItemPrice: leadData.workItemPrice,
        categoryId: leadData.categoryId,
        categoryName: leadData.categoryName || leadData.itemCategory,
        tierDetails: (leadData as any).tierDetails,
        pricingModel: (leadData as any).pricingModel,
        estimatedCost: (leadData as any).estimatedCost,
        serviceType: leadData.serviceType || 'general',
        customerName: leadData.customerName,
        customerPhone: leadData.customerPhone,
        customerEmail: authoritativeEmail || undefined,
        contactTime: leadData.contactTime,
        serviceTitle: leadData.serviceTitle || 'Inquiry',
        customerNotes: leadData.customerNotes,
        status: 'new',
        createdAt: dbPayload.created_at,
        updatedAt: dbPayload.updated_at,
        assignedTo: dbAssignedTo || undefined,
        messages: []
    };

    // Notification (only if assigned partner is a valid DB partner UUID)
    if (dbAssignedTo) {
        try {
            const link = lead.managerId 
                ? `/admin/operations?id=${lead.id}`
                : '/dashboard/leads';

            await addNotification({
                userId: dbAssignedTo,
                message: {
                    ar: `طلب عميل جديد: ${lead.serviceTitle}`,
                    en: `New Client Lead: ${lead.serviceTitle}`,
                },
                link: link,
            });
        } catch {
            // Non-blocking notification
        }
    }

    return lead;
};

export const updateLead = async (leadId: string, updates: Partial<Lead>): Promise<Lead | undefined> => {
    // P0.2 & P1.3: Propagate database errors; no silent localStorage fallback
    const dbUpdates: any = {
        updated_at: new Date().toISOString()
    };
    if (updates.status) dbUpdates.status = updates.status;
    if (updates.assignedTo) dbUpdates.assigned_to = updates.assignedTo;
    if (updates.cityId) dbUpdates.city_id = updates.cityId;

    // If payload attributes changed, merge with current payload
    const { data: currentReq, error: fetchErr } = await supabase
        .from('requests')
        .select('payload')
        .eq('id', leadId)
        .single();

    if (!fetchErr && currentReq) {
        const mergedPayload = { ...(currentReq.payload || {}) };
        if (updates.status) mergedPayload.status = updates.status;
        if (updates.cityId) mergedPayload.cityId = updates.cityId;
        if (updates.designStage !== undefined) mergedPayload.designStage = updates.designStage;
        if (updates.customerNotes !== undefined) mergedPayload.customerNotes = updates.customerNotes;
        if (updates.contactTime !== undefined) mergedPayload.contactTime = updates.contactTime;
        if (updates.partnerId !== undefined) mergedPayload.partnerId = updates.partnerId;
        if (updates.assignedTo !== undefined) mergedPayload.assignedTo = updates.assignedTo;
        dbUpdates.payload = mergedPayload;
    }

    const { data, error } = await supabase
        .from('requests')
        .update(dbUpdates)
        .eq('id', leadId)
        .select()
        .single();

    if (error) {
        console.error('Failed to update lead in database:', error);
        throw new Error(`Failed to update lead: ${error.message}`);
    }

    return mapLeadFromDb(data, []);
};

export const deleteLead = async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('requests').delete().eq('id', id);
    if (error) {
        console.error('Failed to delete lead from database:', error);
        throw new Error(`Failed to delete lead: ${error.message}`);
    }
    return true;
};

export const addMessageToLead = async (leadId: string, messageData: Omit<LeadMessage, 'id' | 'timestamp'>) => {
    // P0.1: Insert into request_messages protected by RLS
    const { error } = await supabase.from('request_messages').insert({
        request_id: leadId,
        sender: messageData.sender,
        sender_id: messageData.senderId,
        type: messageData.type,
        content: messageData.content,
        created_at: new Date().toISOString()
    });

    if (error) {
        console.error('Failed to insert message into database:', error);
        throw new Error(`Failed to send message: ${error.message}`);
    }

    await supabase.from('requests').update({ updated_at: new Date().toISOString() }).eq('id', leadId);
    return getLeadById(leadId);
};
