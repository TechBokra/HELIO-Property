/**
 * Listing period (display window) rules shared by the public "add your property" form,
 * the admin/partner property form and the republish action.
 *
 *  - The start date is never before today (Cairo); it may be later (scheduled listing).
 *  - The end date is optional; when set it must be a later day than the start date.
 *  - A listing is public only inside its window and is archived automatically after it ends
 *    (database: listing_window_open(), archive_expired_listings(), trg_validate_listing_period).
 *
 * Dates travel through the forms as `YYYY-MM-DD` strings and are stored as timestamps:
 * start at the beginning of the day and end at the end of the day, Cairo time.
 */

const CAIRO_TZ = 'Africa/Cairo';

/** Today's date in Cairo as `YYYY-MM-DD`. */
export const cairoToday = (now: Date = new Date()): string =>
    new Intl.DateTimeFormat('en-CA', { timeZone: CAIRO_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** Adds whole days to a `YYYY-MM-DD` string. */
export const addDays = (date: string, days: number): string => {
    const d = new Date(`${date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
};

/** Converts a stored timestamp to the Cairo calendar date (`YYYY-MM-DD`) for date inputs. */
export const toDateInput = (value?: string | null): string => {
    if (!value) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '' : cairoToday(d);
};

/** Cairo UTC offset (e.g. `+02:00` / `+03:00`) on a given calendar date. */
const cairoOffset = (date: string): string => {
    const probe = new Date(`${date}T12:00:00Z`);
    const part = new Intl.DateTimeFormat('en-US', { timeZone: CAIRO_TZ, timeZoneName: 'longOffset' })
        .formatToParts(probe)
        .find((p) => p.type === 'timeZoneName')?.value;
    const match = part?.match(/GMT([+-]\d{2}:\d{2})/);
    return match ? match[1] : '+02:00';
};

export const startDateToTimestamp = (date: string): string => `${date}T00:00:00${cairoOffset(date)}`;
export const endDateToTimestamp = (date: string): string => `${date}T23:59:59${cairoOffset(date)}`;

export type ListingPeriodError = 'startRequired' | 'startInPast' | 'endNotAfterStart';

/**
 * Validates a start/end pair of `YYYY-MM-DD` dates.
 * `originalStart` lets an existing listing keep a start date that is already in the past
 * (editing other fields must not force a new start date).
 */
export const validateListingPeriod = (
    start: string | undefined,
    end: string | undefined,
    options?: { originalStart?: string; today?: string }
): ListingPeriodError | null => {
    const today = options?.today || cairoToday();
    if (!start) return 'startRequired';
    const keepsOriginal = Boolean(options?.originalStart) && toDateInput(options?.originalStart) === start;
    if (!keepsOriginal && start < today) return 'startInPast';
    if (end && end <= start) return 'endNotAfterStart';
    return null;
};

export const listingPeriodErrorMessage = (error: ListingPeriodError, language: 'ar' | 'en'): string => {
    const messages: Record<ListingPeriodError, { ar: string; en: string }> = {
        startRequired: { ar: 'تاريخ بداية العرض مطلوب', en: 'Start date is required' },
        startInPast: { ar: 'تاريخ البداية لا يمكن أن يكون قبل اليوم', en: 'Start date cannot be before today' },
        endNotAfterStart: { ar: 'تاريخ النهاية لازم يكون بعد تاريخ البداية', en: 'End date must be after the start date' },
    };
    return messages[error][language];
};

/** Maps the database trigger errors to a readable message, or returns null. */
export const listingPeriodDbErrorMessage = (message: string | undefined, language: 'ar' | 'en'): string | null => {
    if (!message) return null;
    if (message.includes('LISTING_START_IN_PAST')) return listingPeriodErrorMessage('startInPast', language);
    if (message.includes('LISTING_END_BEFORE_START')) return listingPeriodErrorMessage('endNotAfterStart', language);
    if (message.includes('LISTING_END_IN_PAST'))
        return language === 'ar' ? 'تاريخ النهاية لازم يكون في المستقبل' : 'End date must be in the future';
    return null;
};

export type ListingWindowState = 'scheduled' | 'live' | 'ended' | 'open';

/** Where a listing stands relative to its window right now. */
export const getListingWindowState = (
    start?: string | null,
    end?: string | null,
    now: Date = new Date()
): ListingWindowState => {
    const t = now.getTime();
    if (start && new Date(start).getTime() > t) return 'scheduled';
    if (end && new Date(end).getTime() <= t) return 'ended';
    return end ? 'live' : 'open';
};

export const isWithinListingWindow = (start?: string | null, end?: string | null, now?: Date): boolean => {
    const state = getListingWindowState(start, end, now);
    return state === 'live' || state === 'open';
};

/** Human date for the UI in the page language (Cairo calendar day), e.g. ٢٧ نوفمبر ٢٠٢٦. */
export const formatDisplayDate = (value: string | null | undefined, language: 'ar' | 'en' | string): string => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-GB', {
        timeZone: CAIRO_TZ,
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(d);
};
