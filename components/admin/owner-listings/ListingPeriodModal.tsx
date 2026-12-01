import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Property } from '../../../types';
import { useLanguage } from '../../shared/LanguageContext';
import { useToast } from '../../shared/ToastContext';
import { Button } from '../../ui/Button';
import FormField, { inputClasses } from '../../ui/FormField';
import { extendListingPeriod, republishProperty } from '../../../services/properties';
import { invalidateAllPropertyQueries } from '../../../utils/queryInvalidation';
import {
    addDays,
    cairoToday,
    listingPeriodDbErrorMessage,
    listingPeriodErrorMessage,
    toDateInput,
    validateListingPeriod,
} from '../../../utils/listingPeriod';
import { periodLength } from '../../../utils/ownerListings';

export type ListingPeriodAction = 'republish' | 'extend';

interface ListingPeriodModalProps {
    property: Property | null;
    action: ListingPeriodAction;
    onClose: () => void;
}

const QUICK_DAYS = [7, 15, 30, 60, 90];

/**
 * Republish an archived listing for a new period, or change the end date of a live one.
 * Enforces the listing-period rules (start today or later, end after start).
 */
const ListingPeriodModal: React.FC<ListingPeriodModalProps> = ({ property, action, onClose }) => {
    const { language } = useLanguage();
    const lang = language === 'ar' ? 'ar' : 'en';
    const { showToast } = useToast();
    const queryClient = useQueryClient();
    const today = cairoToday();

    const [start, setStart] = useState(today);
    const [end, setEnd] = useState('');
    const [openEnded, setOpenEnded] = useState(false);

    useEffect(() => {
        if (!property) return;
        const length = periodLength(property) || 30;
        if (action === 'republish') {
            setStart(today);
            setEnd(addDays(today, length));
            setOpenEnded(false);
        } else {
            const currentStart = toDateInput(property.listingStartDate) || today;
            const currentEnd = toDateInput(property.listingEndDate);
            setStart(currentStart);
            const base = currentEnd && currentEnd > today ? currentEnd : today;
            setEnd(addDays(base, 30));
            setOpenEnded(false);
        }
    }, [property, action, today]);

    const effectiveEnd = openEnded ? '' : end;
    const error = (() => {
        if (action === 'republish') return validateListingPeriod(start, effectiveEnd || undefined);
        if (effectiveEnd && effectiveEnd <= start) return 'endNotAfterStart' as const;
        return null;
    })();
    const endInPast = action === 'extend' && effectiveEnd && effectiveEnd < today;

    const mutation = useMutation({
        mutationFn: async () => {
            if (!property) return undefined;
            return action === 'republish'
                ? republishProperty(property.id, { startDate: start, endDate: effectiveEnd || undefined })
                : extendListingPeriod(property, effectiveEnd);
        },
        onSuccess: (updated) => {
            invalidateAllPropertyQueries(queryClient, { propertyId: updated?.id, partnerId: updated?.partnerId, projectId: updated?.projectId });
            showToast(
                action === 'republish'
                    ? (lang === 'ar' ? 'تم إعادة نشر العقار للمدة الجديدة' : 'Listing republished')
                    : (lang === 'ar' ? 'تم تعديل مدة العرض' : 'Listing period updated'),
                'success'
            );
            onClose();
        },
        onError: (err: any) => {
            showToast(listingPeriodDbErrorMessage(err?.message, lang) || err?.message || (lang === 'ar' ? 'تعذر الحفظ' : 'Save failed'), 'error');
        },
    });

    if (!property) return null;

    const quickBase = action === 'republish' ? start : (toDateInput(property.listingEndDate) > today ? toDateInput(property.listingEndDate) : today);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" onClick={onClose}>
            <div className="w-full max-w-md rounded-xl bg-white dark:bg-gray-900 p-6 shadow-xl space-y-4" onClick={(e) => e.stopPropagation()}>
                <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                        {action === 'republish'
                            ? (lang === 'ar' ? 'إعادة نشر لمدة جديدة' : 'Republish for a new period')
                            : (lang === 'ar' ? 'تمديد أو تعديل مدة العرض' : 'Extend or change the period')}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1 truncate">{property.title?.[language] || property.title?.ar}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <FormField label={lang === 'ar' ? 'تاريخ البداية' : 'Start date'} id="periodStart">
                        <input
                            type="date"
                            min={today}
                            value={start}
                            onChange={(e) => setStart(e.target.value)}
                            disabled={action === 'extend'}
                            className={inputClasses}
                        />
                    </FormField>
                    <FormField label={lang === 'ar' ? 'تاريخ النهاية' : 'End date'} id="periodEnd">
                        <input
                            type="date"
                            min={start >= today ? addDays(start, 1) : today}
                            value={openEnded ? '' : end}
                            onChange={(e) => setEnd(e.target.value)}
                            disabled={openEnded}
                            className={inputClasses}
                        />
                    </FormField>
                </div>

                <div className="flex flex-wrap gap-2">
                    {QUICK_DAYS.map((d) => (
                        <button
                            key={d}
                            type="button"
                            onClick={() => { setOpenEnded(false); setEnd(addDays(quickBase, d)); }}
                            className="px-2.5 py-1 rounded-full text-xs font-semibold border border-gray-200 dark:border-gray-700 hover:border-amber-400 hover:text-amber-600"
                        >
                            +{d} {lang === 'ar' ? 'يوم' : 'days'}
                        </button>
                    ))}
                </div>

                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input type="checkbox" checked={openEnded} onChange={(e) => setOpenEnded(e.target.checked)} />
                    {lang === 'ar' ? 'بدون تاريخ نهاية (مفتوح)' : 'No end date (open-ended)'}
                </label>

                {error && <p className="text-sm text-red-600">{listingPeriodErrorMessage(error, lang)}</p>}
                {endInPast && <p className="text-sm text-red-600">{lang === 'ar' ? 'تاريخ النهاية لازم يكون النهارده أو بعده' : 'End date must be today or later'}</p>}

                <div className="flex justify-end gap-2 pt-2">
                    <Button variant="ghost" onClick={onClose}>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</Button>
                    <Button onClick={() => mutation.mutate()} isLoading={mutation.isPending} disabled={Boolean(error) || Boolean(endInPast)}>
                        {action === 'republish' ? (lang === 'ar' ? 'إعادة النشر' : 'Republish') : (lang === 'ar' ? 'حفظ المدة' : 'Save period')}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default ListingPeriodModal;
