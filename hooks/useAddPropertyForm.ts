
import { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { submitIntake } from '../services/intake';
import { RequestType } from '../types';
import { useToast } from '../components/shared/ToastContext';
import { getAllPropertyTypes, getAllFinishingStatuses, getAllAmenities } from '../services/filters';
import { getPlans } from '../services/plans';
import { useLanguage } from '../components/shared/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { useCityStore } from '../store/useCityStore';
import { validateEgyptPhone } from '../utils/propertyFormShared';
import { cairoToday } from '../utils/listingPeriod';
import { usePropertyMedia } from './usePropertyMedia';
import type { PropertyFormData } from '../components/forms/PropertyFormPage';

/** Public owner form = the admin property form fields + the owner's contact details. */
export interface OwnerListingFormData extends PropertyFormData {
    customerName: string;
    customerPhone: string;
    contactTime: string;
    isOwner: boolean;
}

const PURPOSE_STATUS = {
    'For Sale': { en: 'For Sale', ar: 'للبيع' },
    'For Rent': { en: 'For Rent', ar: 'إيجار' },
} as const;

export const useAddPropertyForm = () => {
    const { language, t } = useLanguage();
    const lang = language === 'ar' ? 'ar' : 'en';
    const t_page = t.addPropertyPage;
    const { showToast } = useToast();
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const [currentStep, setCurrentStep] = useState(1);
    const [purpose, setPurpose] = useState<'For Sale' | 'For Rent' | null>(null);
    const [cooperationType, setCooperationType] = useState<'paid_listing' | 'commission' | null>(null);
    const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
    const [formSubmitted, setFormSubmitted] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    const { data: propertyTypes, isLoading: isLoadingPropTypes } = useQuery({ queryKey: ['propertyTypes'], queryFn: getAllPropertyTypes });
    const { data: finishingStatuses, isLoading: isLoadingFinishing } = useQuery({ queryKey: ['finishingStatuses'], queryFn: getAllFinishingStatuses });
    const { data: amenities, isLoading: isLoadingAmenities } = useQuery({ queryKey: ['amenities'], queryFn: getAllAmenities });
    const { data: plans, isLoading: isLoadingPlans } = useQuery({ queryKey: ['plans'], queryFn: getPlans });
    const isLoadingContext = isLoadingPropTypes || isLoadingFinishing || isLoadingPlans || isLoadingAmenities;

    const activeCityId = useCityStore((s) => s.activeCityId);
    const media = usePropertyMedia(lang);

    const buildDefaults = (): OwnerListingFormData => ({
        cityId: activeCityId || 'heliopolis',
        title: { ar: '', en: '' },
        description: { ar: '', en: '' },
        address: { ar: '', en: '' },
        status: { ...PURPOSE_STATUS['For Sale'] },
        type: { en: 'Apartment', ar: 'شقة' },
        finishingStatus: { en: '', ar: '' },
        area: 150,
        priceNumeric: 0,
        beds: 3,
        baths: 2,
        floor: 1,
        amenities: { en: [], ar: [] },
        location: { lat: 30.129, lng: 31.621 },
        listingStatus: 'draft',
        isInCompound: 'false',
        realEstateFinanceAvailable: 'false',
        installmentsAvailable: 'false',
        delivery: { isImmediate: 'true', date: '' },
        installments: { downPayment: 0, monthlyInstallment: 0, years: 0 },
        contactMethod: 'platform',
        ownerPhone: '',
        listingStartDate: cairoToday(),
        listingEndDate: '',
        customerName: '',
        customerPhone: '',
        contactTime: 'evening',
        isOwner: false,
    });

    const methods = useForm<OwnerListingFormData>({ defaultValues: buildDefaults() });
    const { setValue, setError, clearErrors, reset, watch } = methods;

    const mutation = useMutation({
        mutationFn: (data: any) => submitIntake({
            requestType: RequestType.PROPERTY_LISTING_REQUEST,
            domain: 'real_estate',
            formData: {
                customerName: data.customerName,
                customerPhone: data.customerPhone,
                contactTime: data.contactTime,
                cityId: data.cityId,
                ...data.propertyDetails,
                images: data.images,
            },
            contextData: {
                cityId: data.cityId,
                contactTime: data.contactTime,
                propertyDetails: data.propertyDetails,
                cooperationType: data.cooperationType,
                images: data.images,
            }
        }),
        onSuccess: () => {
            setFormSubmitted(true);
            queryClient.invalidateQueries({ queryKey: ['allRequests'] });
            queryClient.invalidateQueries({ queryKey: ['propertyRequests'] });
            queryClient.invalidateQueries({ queryKey: ['unifiedRequests'] });
        },
        onError: (error: any) => {
            console.error("Failed to submit property request:", error);
            showToast(error.message || 'Submission failed. Please try again.', 'error');
        }
    });

    const resetForm = () => {
        reset(buildDefaults());
        media.resetMedia();
        setCooperationType(null);
        setPurpose(null);
        setCurrentStep(1);
        setFormSubmitted(false);
    };

    const nextStep = () => setCurrentStep(prev => prev + 1);
    const prevStep = () => {
        if (currentStep === 3) setCooperationType(null);
        if (currentStep === 2) setPurpose(null);
        setCurrentStep(prev => prev - 1);
    };
    const handlePurposeSelect = (p: 'For Sale' | 'For Rent') => {
        setPurpose(p);
        setValue('status', { ...PURPOSE_STATUS[p] });
        nextStep();
    };
    const handleCooperationSelect = (c: 'paid_listing' | 'commission') => {
        setCooperationType(c);
        nextStep();
    };

    const plansForPurpose = useMemo(() => {
        if (!purpose || !plans?.individual) return {};
        const subCategory = purpose === 'For Sale' ? 'sale' : 'rent';
        return (plans.individual as any)[subCategory] || {};
    }, [purpose, plans]);

    const handleLocationSelect = (location: { lat: number, lng: number }) => {
        setValue('location.lat', location.lat, { shouldValidate: true });
        setValue('location.lng', location.lng, { shouldValidate: true });
        setIsLocationModalOpen(false);
    };

    const onValid = async (formData: OwnerListingFormData) => {
        clearErrors(['isOwner', 'ownerPhone']);

        if (!formData.isOwner) {
            setError('isOwner', { type: 'manual', message: t_page.errors.mustBeOwner });
            showToast(t_page.errors.mustBeOwner, 'error');
            return;
        }
        if (!cooperationType || !purpose) {
            showToast(t_page.errors.cooperationType, 'error');
            return;
        }

        const contactMethod = cooperationType === 'commission' ? 'platform' : (formData.contactMethod || 'platform');
        const ownerPhone = String(formData.ownerPhone || '').trim();
        if (contactMethod === 'direct') {
            const phoneValidation = validateEgyptPhone(ownerPhone, language);
            if (phoneValidation !== true) {
                setError('ownerPhone', { type: 'manual', message: phoneValidation });
                showToast(phoneValidation, 'error');
                return;
            }
        }
        if (!media.hasMainImage) {
            showToast(lang === 'ar' ? 'من فضلك ارفع الصورة الرئيسية للعقار' : 'Please upload the main image', 'error');
            return;
        }

        setIsUploading(true);
        let uploaded: { mainImage: string; gallery: string[] };
        try {
            uploaded = await media.uploadMedia();
        } catch (error) {
            console.error("Upload failed", error);
            showToast(lang === 'ar' ? 'فشل رفع الصور. يرجى التحقق من الاتصال.' : "Failed to upload images. Please check your connection.", "error");
            setIsUploading(false);
            return;
        }
        setIsUploading(false);

        const isImmediate = formData.delivery?.isImmediate !== 'false';
        const [deliveryYear, deliveryMonth] = String(formData.delivery?.date || '').split('-');
        const hasInstallments = formData.installmentsAvailable === 'true';
        const titleAr = formData.title.ar.trim();
        const addressAr = formData.address.ar.trim();

        // Same shape the admin form produces, plus the legacy keys the request review page reads.
        const propertyDetails = {
            cityId: formData.cityId,
            purpose: formData.status,
            title: { ar: titleAr, en: formData.title.en.trim() || titleAr },
            description: { ar: formData.description.ar.trim(), en: formData.description.en.trim() || formData.description.ar.trim() },
            propertyType: formData.type,
            finishingStatus: formData.finishingStatus?.en ? formData.finishingStatus : undefined,
            area: Number(formData.area) || 0,
            price: Number(formData.priceNumeric) || 0,
            bedrooms: Number.isFinite(formData.beds) ? formData.beds : undefined,
            bathrooms: Number.isFinite(formData.baths) ? formData.baths : undefined,
            floor: Number.isFinite(formData.floor) ? formData.floor : undefined,
            address: addressAr || formData.address.en.trim(),
            addressBilingual: { ar: addressAr, en: formData.address.en.trim() || addressAr },
            amenities: formData.amenities,
            location: { lat: Number(formData.location.lat), lng: Number(formData.location.lng) },
            isInCompound: formData.isInCompound === 'true',
            deliveryType: isImmediate ? 'immediate' : 'future',
            deliveryYear: isImmediate ? undefined : deliveryYear,
            deliveryMonth: isImmediate ? undefined : deliveryMonth,
            hasInstallments,
            realEstateFinanceAvailable: formData.realEstateFinanceAvailable === 'true',
            downPayment: hasInstallments ? Number(formData.installments?.downPayment) || 0 : undefined,
            monthlyInstallment: hasInstallments ? Number(formData.installments?.monthlyInstallment) || 0 : undefined,
            years: hasInstallments ? Number(formData.installments?.years) || 0 : undefined,
            listingStartDate: formData.listingStartDate,
            listingEndDate: formData.listingEndDate || undefined,
            contactMethod,
            ownerPhone: ownerPhone || undefined,
        };
        const images = [uploaded.mainImage, ...uploaded.gallery];

        if (cooperationType === 'paid_listing') {
            let priceNumeric = 0;
            const planDetails = plansForPurpose['paid_listing'];
            if (planDetails) {
                const planPriceString = planDetails[language]?.price || "0";
                priceNumeric = parseInt(planPriceString.replace(/[^0-9]/g, ''), 10) || 0;
            }
            if (priceNumeric === 0) {
                priceNumeric = purpose === 'For Sale' ? 500 : 300;
            }

            navigate('/payment', {
                state: {
                    amount: priceNumeric,
                    description: `Property Listing Fee: ${propertyDetails.title.en || 'New Property'}`,
                    type: 'listing_fee',
                    userId: formData.customerPhone,
                    userName: formData.customerName,
                    data: {
                        requesterInfo: { name: formData.customerName, phone: formData.customerPhone },
                        payload: {
                            cityId: formData.cityId,
                            contactTime: formData.contactTime,
                            cooperationType,
                            propertyDetails,
                            images,
                        }
                    }
                }
            });
        } else {
            mutation.mutate({
                cityId: formData.cityId,
                customerName: formData.customerName,
                customerPhone: formData.customerPhone,
                contactTime: formData.contactTime,
                cooperationType,
                propertyDetails,
                images,
            });
        }
    };

    const onInvalid = () => {
        showToast(lang === 'ar' ? 'راجع الحقول المعلَّمة باللون الأحمر.' : 'Please check the highlighted fields.', 'error');
    };

    return {
        currentStep,
        purpose,
        cooperationType,
        plansForPurpose,
        formSubmitted,
        isLoadingContext,
        isLocationModalOpen,
        setIsLocationModalOpen,
        handleLocationSelect,
        nextStep,
        prevStep,
        handlePurposeSelect,
        handleCooperationSelect,
        resetForm,
        methods,
        watchLocation: watch('location'),
        submit: methods.handleSubmit(onValid, onInvalid),
        media,
        propertyTypes: propertyTypes || [],
        finishingStatuses: finishingStatuses || [],
        amenities: amenities || [],
        isSubmitting: mutation.isPending || isUploading,
    };
};
