import React from 'react';
import { FormProvider } from 'react-hook-form';
import { useLanguage } from '../../shared/LanguageContext';
import { Checkbox } from '../../ui/Checkbox';
import { Button } from '../../ui/Button';
import { useAddPropertyForm } from '../../../hooks/useAddPropertyForm';
import FormField, { inputClasses, selectClasses } from '../../ui/FormField';
import { RadioGroup, RadioGroupItem } from '../../ui/RadioGroup';
import PropertyFormSections from '../property/PropertyFormSections';
import { validateEgyptPhone } from '../../../utils/propertyFormShared';

type Step3FormFieldsProps = ReturnType<typeof useAddPropertyForm>;

/**
 * Step 3 of "add your property": the owner's contact details followed by the same property
 * form sections staff use in the dashboard (PropertyFormSections), so both stay identical.
 */
export const Step3FormFields: React.FC<Step3FormFieldsProps> = (props) => {
    const { language, t } = useLanguage();
    const t_page = t.addPropertyPage;
    const { methods, media, cooperationType, isSubmitting, prevStep, submit } = props;
    const { register, watch, formState: { errors } } = methods;
    const watchContactMethod = watch('contactMethod');
    const reqMsg = language === 'ar' ? 'هذا الحقل مطلوب' : 'This field is required';

    return (
        <div className="animate-fadeIn w-full">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{t_page.formTitle}</h2>

            <FormProvider {...methods}>
                <form onSubmit={submit} className="space-y-8" noValidate>
                    <div className="space-y-6 bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 border-b pb-2 border-gray-100 dark:border-gray-700">
                            {language === 'ar' ? 'بيانات المالك' : 'Owner details'}
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <FormField label={language === 'ar' ? 'اسم المالك أو المفوض' : 'Owner or agent name'} id="customerName" error={errors.customerName?.message}>
                                <input type="text" {...register('customerName', { required: reqMsg })} className={inputClasses} />
                            </FormField>
                            <FormField label={language === 'ar' ? 'رقم الهاتف للتواصل' : 'Contact phone'} id="customerPhone" error={errors.customerPhone?.message}>
                                <input
                                    type="tel"
                                    dir="ltr"
                                    placeholder="01012345678"
                                    {...register('customerPhone', { required: reqMsg, validate: (v) => validateEgyptPhone(v, language) })}
                                    className={inputClasses}
                                />
                            </FormField>
                            <FormField label={language === 'ar' ? 'الوقت المناسب للتواصل' : 'Best time to contact'} id="contactTime">
                                <select {...register('contactTime')} className={selectClasses}>
                                    <option value="morning">{language === 'ar' ? 'صباحاً' : 'Morning'}</option>
                                    <option value="afternoon">{language === 'ar' ? 'بعد الظهر' : 'Afternoon'}</option>
                                    <option value="evening">{language === 'ar' ? 'مساءً' : 'Evening'}</option>
                                </select>
                            </FormField>
                        </div>
                    </div>

                    <PropertyFormSections
                        variant="public"
                        propertyTypes={props.propertyTypes}
                        finishingStatuses={props.finishingStatuses}
                        amenities={props.amenities}
                        onOpenMap={() => props.setIsLocationModalOpen(true)}
                        mainImage={media.mainImage}
                        galleryImages={media.galleryImages}
                        handleMainImageChange={media.handleMainImageChange}
                        handleGalleryImagesChange={media.handleGalleryImagesChange}
                        removeGalleryImage={media.removeGalleryImage}
                    />

                    {cooperationType === 'paid_listing' && (
                        <div className="p-6 bg-blue-50 dark:bg-blue-900/10 rounded-lg border border-blue-100 dark:border-blue-800">
                            <label className="block text-sm font-bold text-blue-900 dark:text-blue-300 mb-2">{t_page.contactPreference.title}:</label>
                            <RadioGroup className="flex flex-wrap gap-6">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <RadioGroupItem {...register('contactMethod')} value="platform" id="contact-platform" />
                                    <span className="text-sm text-gray-800 dark:text-gray-200 font-medium">{t_page.contactPreference.platform}</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <RadioGroupItem {...register('contactMethod')} value="direct" id="contact-direct" />
                                    <span className="text-sm text-gray-800 dark:text-gray-200 font-medium">{t_page.contactPreference.direct}</span>
                                </label>
                            </RadioGroup>
                            {watchContactMethod === 'direct' && (
                                <div className="mt-3 animate-fadeIn max-w-sm">
                                    <FormField label={language === 'ar' ? 'رقم الهاتف الظاهر للزوار' : 'Public phone number'} id="ownerPhone" error={errors.ownerPhone?.message}>
                                        <input type="tel" {...register('ownerPhone')} dir="ltr" className={inputClasses} placeholder="01012345678" />
                                    </FormField>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                        <Checkbox
                            id="isOwner"
                            checked={Boolean(watch('isOwner'))}
                            onCheckedChange={(checked) => methods.setValue('isOwner', Boolean(checked), { shouldValidate: true })}
                            className="mt-1"
                        />
                        <div>
                            <label htmlFor="isOwner" className="text-sm font-medium text-gray-900 dark:text-white cursor-pointer">{t_page.confirmationLabel}</label>
                            {errors.isOwner && (
                                <p className="text-red-500 text-xs mt-1 font-semibold">{errors.isOwner.message || t_page.errors.mustBeOwner}</p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row justify-between gap-3 pt-2">
                        <Button type="button" variant="secondary" onClick={prevStep} disabled={isSubmitting} className="w-full sm:w-auto">
                            {t_page.back}
                        </Button>
                        <Button type="submit" isLoading={isSubmitting} size="lg" className="w-full sm:w-auto px-12">
                            {t_page.submitButton}
                        </Button>
                    </div>
                </form>
            </FormProvider>
        </div>
    );
};
