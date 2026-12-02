
import React, { useState } from 'react';
import { at } from '../../../utils/adminText';
import { Link } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import type { FormDefinition, FormFieldType, ValidationRuleType, OperationalDomain } from '../../../types';
import { RequestType } from '../../../types';
import { saveForm } from '../../../services/forms';
import { useToast } from '../../shared/ToastContext';
import { useLanguage } from '../../shared/LanguageContext';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Checkbox } from '../../ui/Checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import FormField, { inputClasses, selectClasses } from '../../ui/FormField';
import { TrashIcon, ArrowUpIcon, ArrowDownIcon, CloseIcon, PlusIcon, CogIcon, ShieldCheckIcon, GlobeAltIcon } from '../../ui/Icons';
import { getFormUsageLocations } from '../../../utils/formUsageMap';

interface AdminFormBuilderProps {
    formToEdit?: FormDefinition;
    onClose: () => void;
}

const fieldTypes: FormFieldType[] = [
    'text', 
    'textarea', 
    'number', 
    'email', 
    'tel', 
    'select', 
    'multi-select', 
    'checkbox', 
    'radio', 
    'date', 
    'file',
    'property_selector',
    'project_selector',
    'partner_selector'
];
const validationTypes: {value: ValidationRuleType, label: string}[] = [
    { value: 'none', label: 'None (Default)' },
    { value: 'email', label: 'Email Address' },
    { value: 'phone_eg', label: 'Egyptian Phone' },
    { value: 'url', label: 'URL / Link' },
    { value: 'number', label: 'Numbers Only' },
    { value: 'file_constraint', label: 'File Constraints (<= 5MB)' },
    { value: 'custom', label: 'Custom Regex Pattern' },
];

const AdminFormBuilder: React.FC<AdminFormBuilderProps> = ({ formToEdit, onClose }) => {
    const { language, t } = useLanguage();
    const isAr = language === 'ar';
    const { showToast } = useToast();
    const [expandedField, setExpandedField] = useState<number | null>(null);

    const { register, control, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<FormDefinition>({
        defaultValues: formToEdit || {
            title: { ar: '', en: '' },
            description: { ar: '', en: '' },
            slug: '',
            domain: 'commercial',
            category: 'public',
            destination: 'crm_leads',
            requestType: RequestType.LEAD,
            version: 1,
            visibility: 'public',
            isActive: true,
            submitButtonLabel: { ar: 'إرسال', en: 'Submit' },
            fields: []
        }
    });

    const { fields, append, remove, swap } = useFieldArray({ control, name: 'fields' });

    const mutation = useMutation({
        mutationFn: saveForm,
        onSuccess: () => {
            showToast(at('Form saved successfully!'), 'success');
            onClose();
        },
        onError: () => showToast(at('Failed to save form.'), 'error')
    });

    const onSubmit = (data: FormDefinition) => {
        mutation.mutate(data);
    };

    const addField = () => {
        append({
            id: `field-${Date.now()}`,
            type: 'text',
            key: `field_${Date.now()}`,
            label: { ar: 'حقل جديد', en: 'New Field' },
            required: false,
            width: 'full',
            validation: { type: 'none' }
        });
        setExpandedField(fields.length); // Auto expand new field
    };
    
    const toggleExpand = (index: number) => {
        setExpandedField(expandedField === index ? null : index);
    };

    return (
        <div className="animate-fadeIn max-w-5xl mx-auto">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                        {formToEdit ? 'Edit Form' : 'Create New Form'}
                    </h2>
                    <p className="text-sm text-gray-500">{at('Design your data collection form with robust validation.')}</p>
                </div>
                <Button variant="secondary" onClick={onClose}><CloseIcon className="w-5 h-5 mr-2"/> {at('Close')}</Button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
                {/* Active Website Usage Panel */}
                {(() => {
                    const currentSlug = watch('slug');
                    const usages = getFormUsageLocations(currentSlug);
                    return (
                        <Card className="border-amber-200 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/10">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2 text-amber-800 dark:text-amber-300">
                                    <GlobeAltIcon className="w-5 h-5" />
                                    {isAr
                                        ? 'مواضع استخدام هذا النموذج في الموقع والمسار المرتبط به'
                                        : 'Active Website Usage (Pages & Routes Using This Form)'}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {usages.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {usages.map((loc, idx) => (
                                            <div
                                                key={`${loc.route}-${idx}`}
                                                className="p-3 rounded-lg bg-white dark:bg-gray-900 border border-amber-200/80 dark:border-amber-800/40 space-y-1.5"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-bold text-sm text-gray-900 dark:text-white">
                                                        {loc.pageName[language]}
                                                    </span>
                                                    {loc.isPublicRoute ? (
                                                        <Link
                                                            to={loc.route}
                                                            className="font-mono text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-300 font-semibold"
                                                        >
                                                            {loc.route}
                                                        </Link>
                                                    ) : (
                                                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 font-semibold">
                                                            {loc.route}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-gray-600 dark:text-gray-400">
                                                    {loc.triggerContext[language]}
                                                </p>
                                                <p className="text-[11px] font-mono text-gray-400">
                                                    {loc.componentName}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-gray-600 dark:text-gray-400">
                                        {isAr
                                            ? `لا يوجد مسار ثابت مرتبط بالمعرّف (${currentSlug || '—'}) حالياً. يمكن استدعاء النموذج برمجياً عبر <DynamicForm slug="${currentSlug || 'your-slug'}" />.`
                                            : `No fixed public route is bound to slug "${currentSlug || '—'}" yet. Render this form via <DynamicForm slug="${currentSlug || 'your-slug'}" />.`}
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    );
                })()}

                {/* Basic Info */}
                <Card>
                    <CardHeader><CardTitle>{at('General Configuration')}</CardTitle></CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField label={at('Form Title (AR)')} id="title.ar" error={errors.title?.ar?.message}>
                            <Input {...register('title.ar', { required: 'Arabic title is required' })} dir="rtl" placeholder="مثال: اتصل بنا" />
                        </FormField>
                        <FormField label={at('Form Title (EN)')} id="title.en" error={errors.title?.en?.message}>
                            <Input {...register('title.en', { required: 'English title is required' })} dir="ltr" placeholder={at('e.g. Contact Us')} />
                        </FormField>
                        
                        <FormField label={at('Slug (Unique ID)')} id="slug" error={errors.slug?.message}>
                            <Input 
                                {...register('slug', { required: 'Slug is required', pattern: { value: /^[a-z0-9-]+$/, message: 'Lowercase letters and hyphens only' } })} 
                                placeholder="unique-form-id" 
                                className="font-mono text-sm"
                            />
                        </FormField>

                         <div className="flex items-end pb-3">
                            <div className="flex items-center gap-2 p-3 border rounded-lg bg-gray-50 dark:bg-gray-800 w-full border-gray-200 dark:border-gray-700">
                                <Checkbox id="isActive" {...register('isActive')} />
                                <label htmlFor="isActive" className="cursor-pointer font-medium">{at('Form is Active')}</label>
                            </div>
                        </div>
                        
                        <FormField label={at('Operational Domain')} id="domain">
                            <Select {...register('domain')} className={selectClasses}>
                                <option value="commercial">{at('Commercial & General')}</option>
                                <option value="real_estate">{at('Real Estate & Listings')}</option>
                                <option value="finishing">{at('Finishing & Contracting')}</option>
                                <option value="decorations">{at('Decorations & Design')}</option>
                                <option value="partners">{at('Partner Network')}</option>
                                <option value="customer_care">{at('Customer Care & Support')}</option>
                            </Select>
                        </FormField>

                        <FormField label={at('Request Type Taxonomy')} id="requestType">
                            <Select {...register('requestType')} className={selectClasses}>
                                <option value={RequestType.LEAD}>{at('LEAD (Commercial / Services)')}</option>
                                <option value={RequestType.PROPERTY_LISTING_REQUEST}>PROPERTY_LISTING_REQUEST</option>
                                <option value={RequestType.PROPERTY_INQUIRY}>PROPERTY_INQUIRY</option>
                                <option value={RequestType.CONTACT_MESSAGE}>CONTACT_MESSAGE</option>
                                <option value={RequestType.PARTNER_APPLICATION}>PARTNER_APPLICATION</option>
                            </Select>
                        </FormField>

                        <FormField label={at('Audience Visibility')} id="visibility">
                            <Select {...register('visibility')} className={selectClasses}>
                                <option value="public">{at('Public (All Visitors)')}</option>
                                <option value="customer">{at('Authenticated Customers Only')}</option>
                                <option value="partner">{at('Partner Portal Only')}</option>
                                <option value="admin">{at('Internal Admin Only')}</option>
                            </Select>
                        </FormField>

                        <FormField label={at('Form Version')} id="version">
                            <Input type="number" {...register('version', { valueAsNumber: true })} min={1} className="font-mono text-sm" />
                        </FormField>

                        <FormField label={at('Category')} id="category">
                            <Select {...register('category')} className={selectClasses}>
                                <option value="public">{at('Public Pages')}</option>
                                <option value="lead_gen">{at('Lead Generation')}</option>
                                <option value="partner_app">{at('Partner Application')}</option>
                                <option value="admin_internal">{at('Internal Admin Form')}</option>
                            </Select>
                        </FormField>

                        <FormField label={at('Destination')} id="destination">
                            <Select {...register('destination')} className={selectClasses}>
                                <option value="crm_messages">{at('CRM: General Messages')}</option>
                                <option value="crm_leads">{at('CRM: Leads Pipeline')}</option>
                                <option value="crm_partners">{at('CRM: Partner Requests')}</option>
                                <option value="email">{at('Email Notification Only')}</option>
                            </Select>
                        </FormField>

                         <FormField label={at('Submit Button (AR)')} id="submitButtonLabel.ar">
                            <Input {...register('submitButtonLabel.ar')} dir="rtl" placeholder="إرسال" />
                        </FormField>
                         <FormField label={at('Submit Button (EN)')} id="submitButtonLabel.en">
                            <Input {...register('submitButtonLabel.en')} dir="ltr" placeholder={at('Submit')} />
                        </FormField>
                    </CardContent>
                </Card>

                {/* Fields Builder */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between sticky top-0 bg-gray-50 dark:bg-gray-900 py-4 z-10 border-b border-gray-200 dark:border-gray-700">
                        <h3 className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
                            <CogIcon className="w-6 h-6 text-amber-500" /> {at('Form Fields')}
                        </h3>
                        <Button type="button" onClick={addField} className="flex items-center gap-2 shadow-md">
                            <PlusIcon className="w-5 h-5" /> {at('Add Field')}
                        </Button>
                    </div>

                    <div className="space-y-4">
                        {fields.map((field, index) => (
                            <div key={field.id} className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 shadow-sm relative group transition-all duration-200 ${expandedField === index ? 'ring-2 ring-amber-500 shadow-md' : 'hover:border-amber-400'}`}>
                                <div className="absolute top-4 right-4 flex gap-1">
                                    <Button type="button" size="icon" variant="ghost" onClick={() => toggleExpand(index)} className={expandedField === index ? 'bg-amber-100 text-amber-600' : ''}><CogIcon className="w-4 h-4" /></Button>
                                    <Button type="button" size="icon" variant="ghost" onClick={() => swap(index, index - 1)} disabled={index === 0}><ArrowUpIcon className="w-4 h-4" /></Button>
                                    <Button type="button" size="icon" variant="ghost" onClick={() => swap(index, index + 1)} disabled={index === fields.length - 1}><ArrowDownIcon className="w-4 h-4" /></Button>
                                    <Button type="button" size="icon" variant="danger" onClick={() => remove(index)}><TrashIcon className="w-4 h-4" /></Button>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pr-32 mb-2 items-center">
                                    <div className="md:col-span-4">
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{at('Label (EN)')}</label>
                                        <Input {...register(`fields.${index}.label.en`, { required: true })} dir="ltr" placeholder={at('Field Name')} className="h-9 text-sm" />
                                    </div>
                                    <div className="md:col-span-3">
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{at('Key (Variable)')}</label>
                                        <Input {...register(`fields.${index}.key`, { required: true, pattern: /^[a-zA-Z0-9_]+$/ })} placeholder="field_key" className="font-mono text-xs h-9 bg-gray-50" />
                                    </div>
                                     <div className="md:col-span-3">
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{at('Type')}</label>
                                        <Select {...register(`fields.${index}.type`)} className={`${selectClasses} h-9 py-1 text-sm`}>
                                            {fieldTypes.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                                        </Select>
                                    </div>
                                    <div className="md:col-span-2 flex items-center pt-5 justify-center">
                                         <Checkbox id={`req-${field.id}`} {...register(`fields.${index}.required`)} />
                                        <label htmlFor={`req-${field.id}`} className="text-sm font-semibold ml-2 cursor-pointer">{at('Required')}</label>
                                    </div>
                                </div>

                                {expandedField === index && (
                                    <div className="mt-4 pt-6 border-t border-gray-100 dark:border-gray-700 animate-fadeIn grid grid-cols-1 lg:grid-cols-2 gap-8">
                                        <div className="space-y-4">
                                            <h4 className="text-sm font-bold text-gray-900 dark:text-white border-b pb-2">{at('Display Options')}</h4>
                                            <div>
                                                <label className="block text-xs font-medium mb-1">{at('Label (Arabic)')}</label>
                                                <Input {...register(`fields.${index}.label.ar`, { required: true })} dir="rtl" placeholder="اسم الحقل" />
                                            </div>
                                             <div>
                                                <label className="block text-xs font-medium mb-1">{at('Placeholder (EN)')}</label>
                                                <Input {...register(`fields.${index}.placeholder.en`)} dir="ltr" />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-medium mb-1">{at('Placeholder (AR)')}</label>
                                                <Input {...register(`fields.${index}.placeholder.ar`)} dir="rtl" />
                                            </div>
                                             <div>
                                                <label className="block text-xs font-medium mb-1">{at('Width Layout')}</label>
                                                <Select {...register(`fields.${index}.width`)} className={selectClasses}>
                                                    <option value="full">Full Width (100%)</option>
                                                    <option value="half">Half Width (50%)</option>
                                                    <option value="third">One Third (33%)</option>
                                                </Select>
                                            </div>
                                            {['select', 'radio', 'checkbox'].includes(watch(`fields.${index}.type`)) && (
                                                <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-md border border-blue-100 dark:border-blue-800">
                                                    <label className="block text-xs font-bold text-blue-800 dark:text-blue-300 mb-1">{at('Options (Comma Separated)')}</label>
                                                    <Input {...register(`fields.${index}.options` as any)} placeholder={at('Option 1, Option 2, Option 3')} />
                                                    <p className="text-[10px] text-blue-600 mt-1">{at('Keys for translation should be defined in localization files.')}</p>
                                                </div>
                                            )}
                                        </div>

                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between border-b border-amber-100 pb-2">
                                                <h4 className="text-sm font-bold text-amber-600 flex items-center gap-2">
                                                    <ShieldCheckIcon className="w-4 h-4" /> {at('Advanced Validation')}
                                                </h4>
                                            </div>
                                            
                                            <div className="bg-amber-50 dark:bg-amber-900/10 p-4 rounded-lg border border-amber-100 dark:border-amber-800/30 space-y-4">
                                                <div>
                                                    <label className="block text-xs font-medium mb-1">{at('Validation Rule')}</label>
                                                    <Select {...register(`fields.${index}.validation.type`)} className={selectClasses}>
                                                        {validationTypes.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                                    </Select>
                                                </div>
                                                
                                                {watch(`fields.${index}.validation.type`) === 'custom' && (
                                                    <div>
                                                        <label className="block text-xs font-medium mb-1">{at('Regex Pattern')}</label>
                                                        <Input {...register(`fields.${index}.validation.pattern`)} placeholder="e.g. ^[A-Z]{3}-\d{3}$" className="font-mono text-xs bg-white" />
                                                    </div>
                                                )}
                                                
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-medium mb-1">{at('Min Length')}</label>
                                                        <Input type="number" {...register(`fields.${index}.validation.minLength`, { valueAsNumber: true })} className="bg-white" />
                                                    </div>
                                                     <div>
                                                        <label className="block text-xs font-medium mb-1">{at('Max Length')}</label>
                                                        <Input type="number" {...register(`fields.${index}.validation.maxLength`, { valueAsNumber: true })} className="bg-white" />
                                                    </div>
                                                </div>

                                                {watch(`fields.${index}.validation.type`) !== 'none' && (
                                                     <div className="grid grid-cols-1 gap-2 pt-2">
                                                        <label className="block text-xs font-medium text-gray-500">{at('Custom Error Message')}</label>
                                                        <Input {...register(`fields.${index}.validation.errorMessage.en`)} placeholder={at('English Error Message')} className="bg-white text-xs" />
                                                        <Input {...register(`fields.${index}.validation.errorMessage.ar`)} placeholder="رسالة الخطأ بالعربية" dir="rtl" className="bg-white text-xs" />
                                                     </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                    
                    {fields.length === 0 && (
                        <div className="text-center py-12 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg">
                            <p className="text-gray-500 mb-4">{at('No fields added yet.')}</p>
                            <Button type="button" onClick={addField} variant="outline">{at('Start Adding Fields')}</Button>
                        </div>
                    )}
                </div>
                
                <div className="sticky bottom-0 bg-white/95 dark:bg-gray-900/95 backdrop-blur p-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-4 z-20 shadow-lg rounded-b-lg -mx-4 -mb-4">
                    <Button type="button" variant="secondary" onClick={onClose}>{at('Cancel')}</Button>
                    <Button type="submit" isLoading={isSubmitting}>{at('Save Form')}</Button>
                </div>
            </form>
        </div>
    );
};

export default AdminFormBuilder;
