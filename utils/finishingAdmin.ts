import type { Lead, LeadStatus, Partner } from '../types';

/**
 * Finishing requests in the marketplace model: every request goes to a company or engineer
 * (assigned_to / partnerId). The platform oversees them; it does not execute the work itself.
 */
export const isFinishingLead = (lead: Pick<Lead, 'serviceType'>): boolean => lead.serviceType === 'finishing';

export type FinishingBucket = 'new' | 'followUp' | 'execution' | 'completed' | 'cancelled';

export const FINISHING_BUCKET_STATUSES: Record<FinishingBucket, LeadStatus[]> = {
    new: ['new'],
    followUp: ['contacted', 'site-visit', 'quoted'],
    execution: ['in-progress'],
    completed: ['completed'],
    cancelled: ['cancelled'],
};

export const FINISHING_BUCKET_LABELS: Record<FinishingBucket, { ar: string; en: string }> = {
    new: { ar: 'جديدة', en: 'New' },
    followUp: { ar: 'تحت المتابعة والتسعير', en: 'Follow-up & quoting' },
    execution: { ar: 'قيد التنفيذ', en: 'In execution' },
    completed: { ar: 'مكتملة', en: 'Completed' },
    cancelled: { ar: 'ملغاة', en: 'Cancelled' },
};

export const getFinishingBucket = (status: string): FinishingBucket => {
    for (const [bucket, statuses] of Object.entries(FINISHING_BUCKET_STATUSES)) {
        if ((statuses as string[]).includes(status)) return bucket as FinishingBucket;
    }
    if (status === 'in_progress') return 'execution';
    return 'new';
};

export const LEAD_STATUS_LABELS: Record<string, { ar: string; en: string }> = {
    new: { ar: 'جديد', en: 'New' },
    contacted: { ar: 'تم التواصل', en: 'Contacted' },
    'site-visit': { ar: 'معاينة', en: 'Site visit' },
    quoted: { ar: 'تم التسعير', en: 'Quoted' },
    'in-progress': { ar: 'قيد التنفيذ', en: 'In progress' },
    completed: { ar: 'مكتمل', en: 'Completed' },
    cancelled: { ar: 'ملغي', en: 'Cancelled' },
};

export const QUOTE_STATUS_LABELS: Record<string, { ar: string; en: string }> = {
    draft: { ar: 'مسودة', en: 'Draft' },
    submitted: { ar: 'مقدَّم', en: 'Submitted' },
    accepted: { ar: 'مقبول', en: 'Accepted' },
    rejected: { ar: 'مرفوض', en: 'Rejected' },
    withdrawn: { ar: 'مسحوب', en: 'Withdrawn' },
    expired: { ar: 'منتهي', en: 'Expired' },
};

export const labelFor = (map: Record<string, { ar: string; en: string }>, key: string, isAr: boolean) =>
    map[key] ? (isAr ? map[key].ar : map[key].en) : key;

/** The company/engineer handling the request. */
export const getLeadPartnerId = (lead: Pick<Lead, 'assignedTo' | 'partnerId'>): string | undefined =>
    lead.assignedTo || lead.partnerId || undefined;

export const buildPartnerNameMap = (partners: Partner[] | undefined, isAr = true): Map<string, string> => {
    const map = new Map<string, string>();
    (partners || []).forEach((p: any) => map.set(p.id, (isAr ? p.nameAr || p.name : p.name || p.nameAr) || p.id));
    return map;
};

/** A finishing request sitting with a company that is not a finishing provider (wrong routing). */
export const isMisrouted = (lead: Pick<Lead, 'assignedTo' | 'partnerId'>, partnerTypes: Map<string, string>): boolean => {
    const pid = getLeadPartnerId(lead);
    return !!pid && partnerTypes.has(pid) && partnerTypes.get(pid) !== 'finishing';
};

/** Days since the request was last touched; used to flag requests nobody has moved. */
export const daysSince = (iso?: string, now: number = Date.now()): number => {
    if (!iso) return 0;
    const t = new Date(iso).getTime();
    return Number.isFinite(t) ? Math.floor((now - t) / 86_400_000) : 0;
};

export const STALE_NEW_DAYS = 3;

export interface FinishingStats {
    total: number;
    byBucket: Record<FinishingBucket, number>;
    unassigned: number;
    staleNew: number;
}

export const computeFinishingStats = (leads: Lead[], now: number = Date.now()): FinishingStats => {
    const byBucket: Record<FinishingBucket, number> = { new: 0, followUp: 0, execution: 0, completed: 0, cancelled: 0 };
    let unassigned = 0;
    let staleNew = 0;
    leads.forEach((l) => {
        const b = getFinishingBucket(l.status);
        byBucket[b] += 1;
        if (!getLeadPartnerId(l)) unassigned += 1;
        if (b === 'new' && daysSince(l.createdAt, now) >= STALE_NEW_DAYS) staleNew += 1;
    });
    return { total: leads.length, byBucket, unassigned, staleNew };
};
