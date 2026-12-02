import type { AddPropertyRequest, Property } from '../types';
import { cairoToday, getListingWindowState, toDateInput } from './listingPeriod';

/**
 * Owner listings = properties that came from an approved public "add your property" request.
 * They are managed in their own admin section (/admin/owner-listings), separate from the
 * partners' and platform listings.
 */
export const isOwnerListing = (p: Pick<Property, 'sourceType' | 'sourceRequestId'>): boolean =>
    p.sourceType === 'owner_public' || Boolean(p.sourceRequestId);

/** Days before the end date at which a live listing counts as "ending soon". */
export const EXPIRING_SOON_DAYS = 7;

export type OwnerListingState = 'draft' | 'scheduled' | 'live' | 'expiring' | 'ended' | 'archived' | 'sold';

const dayDiff = (from: string, to: string) =>
    Math.round((new Date(`${to}T12:00:00Z`).getTime() - new Date(`${from}T12:00:00Z`).getTime()) / 86400000);

/** Whole days left until the end date (0 = ends today), or null when there is no end date. */
export const daysLeft = (p: Pick<Property, 'listingEndDate'>, today: string = cairoToday()): number | null => {
    const end = toDateInput(p.listingEndDate);
    return end ? dayDiff(today, end) : null;
};

/** Days between start and end (null without an end date). */
export const periodLength = (p: Pick<Property, 'listingStartDate' | 'listingEndDate'>): number | null => {
    const start = toDateInput(p.listingStartDate);
    const end = toDateInput(p.listingEndDate);
    return start && end ? Math.max(0, dayDiff(start, end)) : null;
};

export const getOwnerListingState = (p: Property, now: Date = new Date()): OwnerListingState => {
    if (p.listingStatus === 'sold') return 'sold';
    if (p.listingStatus === 'draft') return 'draft';
    if (p.listingStatus === 'inactive') {
        return p.archiveReason === 'listing_period_ended' ? 'ended' : 'archived';
    }
    const window = getListingWindowState(p.listingStartDate, p.listingEndDate, now);
    if (window === 'scheduled') return 'scheduled';
    if (window === 'ended') return 'ended';
    const left = daysLeft(p, cairoToday(now));
    if (left !== null && left <= EXPIRING_SOON_DAYS) return 'expiring';
    return 'live';
};

export const OWNER_LISTING_STATE_LABELS: Record<OwnerListingState, { ar: string; en: string; className: string }> = {
    live: { ar: 'معروض', en: 'Live', className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800' },
    expiring: { ar: 'ينتهي قريباً', en: 'Ending soon', className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800' },
    scheduled: { ar: 'مجدول', en: 'Scheduled', className: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800' },
    ended: { ar: 'انتهت المدة', en: 'Period ended', className: 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700' },
    archived: { ar: 'مؤرشف يدوياً', en: 'Archived', className: 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700' },
    draft: { ar: 'مسودة', en: 'Draft', className: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800' },
    sold: { ar: 'تم البيع/التأجير', en: 'Sold / rented', className: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800' },
};

/** Request statuses grouped the way the owner-listings section shows them. */
export type OwnerRequestBucket = 'pending' | 'approved' | 'rejected';

export const getOwnerRequestBucket = (r: Pick<AddPropertyRequest, 'status'>): OwnerRequestBucket => {
    if (r.status === 'approved' || r.status === 'closed') return 'approved';
    if (r.status === 'rejected') return 'rejected';
    return 'pending';
};

export const REQUEST_STATUS_LABELS: Record<string, { ar: string; en: string }> = {
    new: { ar: 'جديد', en: 'New' },
    pending: { ar: 'قيد الانتظار', en: 'Pending' },
    reviewed: { ar: 'تمت المراجعة', en: 'Reviewed' },
    contacted: { ar: 'تم التواصل', en: 'Contacted' },
    assigned: { ar: 'تم الإسناد', en: 'Assigned' },
    'in-progress': { ar: 'قيد المعالجة', en: 'In progress' },
    approved: { ar: 'تمت الموافقة', en: 'Approved' },
    rejected: { ar: 'مرفوض', en: 'Rejected' },
    closed: { ar: 'مغلق', en: 'Closed' },
};

/** WhatsApp link for an Egyptian mobile number (01xxxxxxxxx). */
export const whatsappLink = (phone?: string | null): string | null => {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return null;
    const intl = digits.startsWith('20') ? digits : digits.startsWith('0') ? `2${digits}` : `20${digits}`;
    return `https://wa.me/${intl}`;
};

/** Payment status of a paid listing request, in the page language. */
export const paymentStatusLabel = (status: string | undefined | null, ar: boolean): string => {
    const map: Record<string, [string, string]> = {
        paid: ['مدفوع', 'Paid'],
        pending: ['لم يُدفع بعد', 'Unpaid'],
        reviewing: ['قيد المراجعة', 'Under review'],
        failed: ['فشل الدفع', 'Failed'],
        refunded: ['مسترد', 'Refunded'],
    };
    if (!status) return '';
    return map[status] ? map[status][ar ? 0 : 1] : status;
};
