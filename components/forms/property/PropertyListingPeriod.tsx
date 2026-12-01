import React from 'react';
import { useFormContext } from 'react-hook-form';
import { useLanguage } from '../../shared/LanguageContext';
import FormField, { inputClasses } from '../../ui/FormField';
import {
    addDays,
    cairoToday,
    getListingWindowState,
    listingPeriodErrorMessage,
    toDateInput,
    validateListingPeriod,
} from '../../../utils/listingPeriod';

interface PropertyListingPeriodProps {
    /** Stored start of an existing listing; it may stay as is even when already past. */
    originalStart?: string | null;
    originalEnd?: string | null;
    /** Shows the archived notice for listings whose period ended. */
    archivedAt?: string | null;
}

/**
 * Display window of a listing: start date (today or later) and an optional end date after it.
 * Used by the admin/partner property form and the public "add your property" form.
 * Form fields: `listingStartDate` and `listingEndDate` as `YYYY-MM-DD`.
 */
const PropertyListingPeriod: React.FC<PropertyListingPeriodProps> = ({ originalStart, originalEnd, archivedAt }) => {
    const { register, watch, getValues, trigger, formState: { errors } } = useFormContext<any>();
    const { language } = useLanguage();
    const lang = language === 'ar' ? 'ar' : 'en';
    const today = cairoToday();

    const start: string = watch('listingStartDate') || '';
    const keepsPastStart = Boolean(originalStart) && toDateInput(originalStart) === start && start < today;
    const minStart = keepsPastStart ? start : today;
    const minEnd = addDays(start && start > today ? start : today, 1);

    const state = getListingWindowState(originalStart, originalEnd);
    const startError = (errors?.listingStartDate?.message as string | undefined) || undefined;
    const endError = (errors?.listingEndDate?.message as string | undefined) || undefined;

    const durationDays = (() => {
        const end = watch('listingEndDate');
        if (!start || !end || end <= start) return null;
        return Math.round((new Date(`${end}T12:00:00Z`).getTime() - new Date(`${start}T12:00:00Z`).getTime()) / 86400000);
    })();

    return (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 border-b pb-2 border-gray-100 dark:border-gray-700">
                {lang === 'ar' ? 'مدة العرض' : 'Listing period'}
            </h2>

            {archivedAt && (
                <div className="text-sm rounded-lg border border-gray-300 bg-gray-50 dark:bg-gray-900/40 dark:border-gray-600 p-3 text-gray-700 dark:text-gray-300">
                    {lang === 'ar'
                        ? 'العقار ده اتأرشف لأن مدة عرضه خلصت. حدّد مدة جديدة وخلّي حالة الإعلان «نشط» لإعادة نشره.'
                        : 'This listing was archived because its period ended. Set a new period and make it Active to republish it.'}
                </div>
            )}
            {!archivedAt && state === 'scheduled' && (
                <div className="text-sm rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-800 p-3 text-blue-800 dark:text-blue-300">
                    {lang === 'ar' ? 'العرض مجدول ويظهر للزوار من تاريخ البداية.' : 'Scheduled: visitors see it from the start date.'}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField label={lang === 'ar' ? 'تاريخ بداية العرض' : 'Start date'} id="listingStartDate" error={startError}>
                    <input
                        type="date"
                        min={minStart}
                        {...register('listingStartDate', {
                            validate: (value: string) => {
                                const err = validateListingPeriod(value, undefined, { originalStart: originalStart || undefined });
                                return err ? listingPeriodErrorMessage(err, lang) : true;
                            },
                            onChange: () => { if (getValues('listingEndDate')) trigger('listingEndDate'); },
                        })}
                        className={inputClasses}
                    />
                </FormField>
                <FormField
                    label={lang === 'ar' ? 'تاريخ نهاية العرض (اختياري)' : 'End date (optional)'}
                    id="listingEndDate"
                    error={endError}
                >
                    <input
                        type="date"
                        min={minEnd}
                        {...register('listingEndDate', {
                            validate: (value: string) => {
                                if (!value) return true;
                                const err = validateListingPeriod(getValues('listingStartDate'), value, {
                                    originalStart: originalStart || undefined,
                                });
                                return err === 'endNotAfterStart' ? listingPeriodErrorMessage(err, lang) : true;
                            },
                        })}
                        className={inputClasses}
                    />
                </FormField>
            </div>
            <p className="text-xs text-gray-500">
                {durationDays
                    ? (lang === 'ar'
                        ? `مدة العرض ${durationDays} يوم، وبعدها العقار بيتأرشف تلقائياً ويقدر المشرف يعيد نشره لمدة جديدة.`
                        : `${durationDays}-day listing; it is archived automatically afterwards and staff can republish it.`)
                    : (lang === 'ar'
                        ? 'تاريخ البداية من النهارده أو بعد كده. لو حددت تاريخ نهاية لازم يكون بعد البداية، والعقار بيتأرشف تلقائياً بعده.'
                        : 'Start today or later. An end date must be after the start; the listing is archived automatically after it.')}
            </p>
        </div>
    );
};

export default PropertyListingPeriod;
