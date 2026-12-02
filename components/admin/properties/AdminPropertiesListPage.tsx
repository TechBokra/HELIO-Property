import React, { useState, useMemo, useEffect, useRef } from 'react';
import { at } from '../../../utils/adminText';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAllProperties, updateProperty, deleteProperty, archiveExpiredListings, republishProperty } from '../../../services/properties';
import {
    addDays,
    cairoToday,
    getListingWindowState,
    listingPeriodDbErrorMessage,
    listingPeriodErrorMessage,
    toDateInput,
    validateListingPeriod,
} from '../../../utils/listingPeriod';
import FormField, { inputClasses } from '../../ui/FormField';
import { isOwnerListing } from '../../../utils/ownerListings';
import { useAdminTable } from '../../hooks/useAdminTable';
import { useLanguage } from '../../shared/LanguageContext';
import type { Property, ListingStatus } from '../../../types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/Table';
import Pagination from '../../shared/Pagination';
import { Input } from '../../ui/Input';
import { Button } from '../../ui/Button';
import ConfirmationModal from '../../shared/ConfirmationModal';
import { ResponsiveList } from '../../shared/ResponsiveList';
import { Card, CardContent } from '../../ui/Card';
import TableSkeleton from '../../shared/TableSkeleton';
import { LocationMarkerIcon, CalendarIcon } from '../../ui/Icons';
import { Select } from '../../ui/Select';
import ErrorState from '../../shared/ErrorState';
import { getAllPropertyTypes, getAllFinishingStatuses } from '../../../services/filters';
import { StatusBadge } from '../../ui/StatusBadge';
import { useToast } from '../../shared/ToastContext';
import { useCityStore } from '../../../store/useCityStore';
import { useAuth } from '../../auth/AuthContext';
import { filterRecordsByCityScope } from '../../../utils/cityScope';
import { invalidateAllPropertyQueries } from '../../../utils/queryInvalidation';
import { getEffectivePropertySource, propertyQueryKeys } from '../../../utils/propertyQueryKeys';

type LifecycleTab = 'all' | 'scheduled' | 'archived';

/** Archived because its period ended (or already past its end date but not yet archived). */
const isPeriodEnded = (p: Property) =>
    p.archiveReason === 'listing_period_ended' ||
    (p.listingStatus === 'active' && getListingWindowState(p.listingStartDate, p.listingEndDate) === 'ended');

const isScheduled = (p: Property) =>
    p.listingStatus === 'active' && getListingWindowState(p.listingStartDate, p.listingEndDate) === 'scheduled';

const matchesTab = (p: Property, tab: LifecycleTab) => {
    if (tab === 'scheduled') return isScheduled(p);
    if (tab === 'archived') return isPeriodEnded(p) || p.listingStatus === 'inactive';
    return true;
};

interface AdminPropertiesListPageProps {
    title?: string;
    subtitle?: string;
    properties?: Property[];
    isLoading?: boolean;
    hideFilters?: ('search' | 'partner' | 'source')[];
}

const AdminPropertiesListPage: React.FC<AdminPropertiesListPageProps> = ({
    title: propTitle,
    subtitle: propSubtitle,
    properties: propProperties,
    isLoading: propIsLoading,
    hideFilters,
}) => {
    const { language, t } = useLanguage();
    const t_admin = t?.adminDashboard || {};
    const { showToast } = useToast();
    const queryClient = useQueryClient();
    const [searchParams, setSearchParams] = useSearchParams();

    const safeHideFilters = useMemo(() => Array.isArray(hideFilters) ? hideFilters : [], [hideFilters]);

    const [selectedProperties, setSelectedProperties] = useState<string[]>([]);
    const [actionToConfirm, setActionToConfirm] = useState<'activate' | 'deactivate' | 'delete' | null>(null);
    const highlightedId = searchParams.get('highlight');

    const { currentUser } = useAuth();
    const adminCityScope = useCityStore((s) => s.adminCityScope);
    const cities = useCityStore((s) => s.cities);
    const propertySource = getEffectivePropertySource();

    // Fetch data
    const { data: fetchedProperties, isLoading: fetchedIsLoading, isError, refetch } = useQuery({ 
        queryKey: propertyQueryKeys.operationalAll(currentUser, propertySource), 
        queryFn: () => getAllProperties(),
        enabled: !propProperties 
    });

    const { data: propertyTypes } = useQuery({ queryKey: ['propertyTypes'], queryFn: getAllPropertyTypes });
    const { data: finishingStatuses } = useQuery({ queryKey: ['finishingStatuses'], queryFn: getAllFinishingStatuses });

    const getCityBadgeName = (cityId?: string) => {
        const target = cities.find(c => c.id === (cityId || 'heliopolis'));
        return target ? target.name[language] : (language === 'ar' ? 'هليوبوليس الجديدة' : 'New Heliopolis');
    };

    const properties = useMemo(() => {
        // Owner listings (from "add your property" requests) are managed in /admin/owner-listings.
        const base = propProperties || (fetchedProperties || []).filter((p) => !isOwnerListing(p));
        return filterRecordsByCityScope(base, adminCityScope, currentUser);
    }, [propProperties, fetchedProperties, adminCityScope, currentUser]);

    const isLoading = propIsLoading || fetchedIsLoading;

    // Archive listings whose period ended as soon as staff open the list (the daily job does
    // the same; public pages already hide them).
    const archiveRan = useRef(false);
    useEffect(() => {
        if (archiveRan.current) return;
        archiveRan.current = true;
        archiveExpiredListings().then((count) => {
            if (count > 0) invalidateAllPropertyQueries(queryClient);
        });
    }, [queryClient]);

    const activeTab = (['scheduled', 'archived'].includes(searchParams.get('tab') || '')
        ? searchParams.get('tab')
        : 'all') as LifecycleTab;
    const setTab = (tab: LifecycleTab) => {
        setSearchParams((prev) => {
            if (tab === 'all') prev.delete('tab');
            else prev.set('tab', tab);
            return prev;
        }, { replace: true });
    };
    const tabCounts = useMemo(() => ({
        all: properties.length,
        scheduled: properties.filter((p) => matchesTab(p, 'scheduled')).length,
        archived: properties.filter((p) => matchesTab(p, 'archived')).length,
    }), [properties]);
    const tabProperties = useMemo(() => properties.filter((p) => matchesTab(p, activeTab)), [properties, activeTab]);

    // Republish an archived listing for a new period
    const [republishTarget, setRepublishTarget] = useState<Property | null>(null);
    const [republishStart, setRepublishStart] = useState('');
    const [republishEnd, setRepublishEnd] = useState('');
    const openRepublish = (prop: Property) => {
        const today = cairoToday();
        const start = toDateInput(prop.listingStartDate);
        const end = toDateInput(prop.listingEndDate);
        const durationDays = start && end && end > start
            ? Math.round((new Date(`${end}T12:00:00Z`).getTime() - new Date(`${start}T12:00:00Z`).getTime()) / 86400000)
            : 30;
        setRepublishStart(today);
        setRepublishEnd(addDays(today, durationDays));
        setRepublishTarget(prop);
    };
    const republishError = republishTarget ? validateListingPeriod(republishStart, republishEnd || undefined) : null;
    const republishMutation = useMutation({
        mutationFn: () => republishProperty(republishTarget!.id, { startDate: republishStart, endDate: republishEnd || undefined }),
        onSuccess: (updated) => {
            invalidateAllPropertyQueries(queryClient, { propertyId: updated?.id, partnerId: updated?.partnerId, projectId: updated?.projectId });
            showToast(language === 'ar' ? 'تم إعادة نشر العقار للمدة الجديدة' : 'Listing republished for the new period', 'success');
            setRepublishTarget(null);
        },
        onError: (err: any) => {
            showToast(listingPeriodDbErrorMessage(err?.message, language === 'ar' ? 'ar' : 'en') || err?.message || (language === 'ar' ? 'تعذر إعادة النشر' : 'Republish failed'), 'error');
        },
    });

    // Initial filters from URL
    const initialFilters = useMemo(() => ({
        status: searchParams.get('status') || 'all',
        type: searchParams.get('type') || 'all',
        finishing: searchParams.get('finishing') || 'all',
        verification: searchParams.get('verification') || 'all',
        availability: searchParams.get('availability') || 'all',
    }), [searchParams]);

    const { paginatedItems, totalPages, currentPage, setCurrentPage, searchTerm, setSearchTerm, filters, setFilter } = useAdminTable({
        data: tabProperties,
        itemsPerPage: 10,
        initialSort: { key: 'listingStartDate', direction: 'descending' },
        initialFilters,
        searchFn: (item: Property, term) => {
            if (!item) return false;
            const titleEn = item.title?.en ? String(item.title.en).toLowerCase() : '';
            const titleAr = item.title?.ar ? String(item.title.ar).toLowerCase() : '';
            const partnerName = item.partnerName ? String(item.partnerName).toLowerCase() : '';
            const refNumber = item.referenceNumber ? String(item.referenceNumber).toLowerCase() : '';
            const id = item.id ? String(item.id).toLowerCase() : '';
            return (
                titleEn.includes(term) ||
                titleAr.includes(term) ||
                partnerName.includes(term) ||
                refNumber.includes(term) ||
                id.includes(term)
            );
        },
        filterFns: {
            status: (item: Property, value: string) => item?.listingStatus === value,
            type: (item: Property, value: string) => (item?.type?.en || '') === value,
            finishing: (item: Property, value: string) => (item?.finishingStatus?.en || '') === value,
            verification: (item: Property, value: string) => item?.verificationStatus === value,
            availability: (item: Property, value: string) => (item?.availabilityStatus || 'available') === value,
        },
    });

    const mutation = useMutation({
        mutationFn: ({ id, status }: { id: string, status: ListingStatus }) => updateProperty(id, { listingStatus: status }),
        onSuccess: (updated, variables) => {
            invalidateAllPropertyQueries(queryClient, {
                propertyId: updated?.id || variables.id,
                projectId: updated?.projectId,
                partnerId: updated?.partnerId,
            });
            showToast(language === 'ar' ? 'تم تحديث حالة النشر بنجاح' : 'Listing status updated', 'success');
        },
        onError: (err: any) => {
            showToast(err?.message || (language === 'ar' ? 'فشل تحديث حالة النشر' : 'Failed to update listing status'), 'error');
        },
    });

    const verificationMutation = useMutation({
        mutationFn: ({ id, verificationStatus }: { id: string, verificationStatus: 'verified' | 'pending' }) => 
            updateProperty(id, { verificationStatus }),
        onSuccess: (updated, variables) => {
            invalidateAllPropertyQueries(queryClient, {
                propertyId: updated?.id || variables.id,
                projectId: updated?.projectId,
                partnerId: updated?.partnerId,
            });
            showToast(language === 'ar' ? 'تم تحديث حالة التوثيق' : 'Verification updated', 'success');
        },
        onError: (err: any) => {
            showToast(err?.message || (language === 'ar' ? 'فشل تحديث التوثيق' : 'Failed to update verification'), 'error');
        },
    });

    const availabilityMutation = useMutation({
        mutationFn: ({ id, availabilityStatus }: { id: string, availabilityStatus: 'available' | 'reserved' | 'sold' }) => 
            updateProperty(id, { 
                availabilityStatus, 
                listingStatus: availabilityStatus === 'sold' ? 'sold' : 'active' 
            }),
        onSuccess: (updated, variables) => {
            invalidateAllPropertyQueries(queryClient, {
                propertyId: updated?.id || variables.id,
                projectId: updated?.projectId,
                partnerId: updated?.partnerId,
            });
            showToast(language === 'ar' ? 'تم تحديث الإتاحة' : 'Availability updated', 'success');
        },
        onError: (err: any) => {
            showToast(err?.message || (language === 'ar' ? 'فشل تحديث الإتاحة' : 'Failed to update availability'), 'error');
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => deleteProperty(id),
        onSuccess: (_ok, id) => {
            invalidateAllPropertyQueries(queryClient, { propertyId: id });
            showToast(language === 'ar' ? 'تم حذف العقار' : 'Property deleted', 'success');
        },
        onError: (err: any) => {
            showToast(err?.message || (language === 'ar' ? 'فشل حذف العقار' : 'Failed to delete property'), 'error');
        },
    });
    
    const handleSelect = (propertyId: string) => {
        setSelectedProperties(prev =>
            prev.includes(propertyId) ? prev.filter(id => id !== propertyId) : [...prev, propertyId]
        );
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedProperties(paginatedItems.map(p => p.id));
        } else {
            setSelectedProperties([]);
        }
    };

    const handleBulkAction = async () => {
        if (!actionToConfirm) return;
        try {
            const promises = selectedProperties.map(id => {
                switch (actionToConfirm) {
                    case 'activate': return updateProperty(id, { listingStatus: 'active' });
                    case 'deactivate': return updateProperty(id, { listingStatus: 'inactive' });
                    case 'delete': return deleteProperty(id);
                }
                return Promise.resolve();
            });
            await Promise.all(promises);
            invalidateAllPropertyQueries(queryClient);
            showToast(language === 'ar' ? 'تم تنفيذ الإجراء بنجاح' : 'Bulk action completed', 'success');
            setSelectedProperties([]);
        } catch (err: any) {
            showToast(err?.message || (language === 'ar' ? 'تعذر تنفيذ الإجراء' : 'Bulk action failed'), 'error');
        } finally {
            setActionToConfirm(null);
        }
    };
    
    const updateUrlFilter = (key: string, value: string) => {
        setFilter(key, value);
        setSearchParams(prev => {
            if (value === 'all') prev.delete(key);
            else prev.set(key, value);
            return prev;
        }, { replace: true });
    };
    
    const renderPeriod = (prop: Property) => {
        const start = toDateInput(prop.listingStartDate);
        const end = toDateInput(prop.listingEndDate);
        if (!end && !isScheduled(prop)) return null;
        const ended = isPeriodEnded(prop);
        const scheduled = isScheduled(prop);
        const cls = ended
            ? 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700'
            : scheduled
                ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800';
        const label = ended
            ? (language === 'ar' ? 'انتهت المدة' : 'Ended')
            : scheduled
                ? (language === 'ar' ? 'مجدول' : 'Scheduled')
                : (language === 'ar' ? 'معروض' : 'Live');
        return (
            <span className={`mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${cls}`} dir="ltr">
                <span dir={language === 'ar' ? 'rtl' : 'ltr'}>{label}</span> · {start} → {end || '∞'}
            </span>
        );
    };

    const renderTable = (items: Property[]) => (
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow border border-gray-200 dark:border-gray-700 overflow-hidden">
             {selectedProperties.length > 0 && (
                <div className="px-6 py-3 bg-gray-50 dark:bg-gray-800 flex items-center gap-4 border-b border-gray-200 dark:border-gray-700">
                    <span className="font-semibold text-sm">{selectedProperties.length} {t_admin.bulkActions.selected}</span>
                    <div className="flex gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setActionToConfirm('activate')}> {t_admin.bulkActions.activate}</Button>
                        <Button variant="ghost" size="sm" onClick={() => setActionToConfirm('deactivate')}>{t_admin.bulkActions.deactivate}</Button>
                        <Button variant="ghost" size="sm" className="text-red-500" onClick={() => setActionToConfirm('delete')}>{t_admin.bulkActions.delete}</Button>
                    </div>
                    <button onClick={() => setSelectedProperties([])} className={`text-sm font-medium text-gray-500 hover:text-gray-700 ${language === 'ar' ? 'mr-auto' : 'ml-auto'}`}>{t_admin.bulkActions.clear}</button>
                </div>
            )}
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-12"><input type="checkbox" onChange={handleSelectAll} checked={selectedProperties.length === items.length && items.length > 0} /></TableHead>
                        <TableHead>{language === 'ar' ? 'الكود' : 'Ref'}</TableHead>
                        <TableHead>{t_admin.propertyTable.image}</TableHead>
                        <TableHead>{t.dashboard.propertyTable.title}</TableHead>
                        <TableHead>{t.propertiesPage.typeLabel}</TableHead>
                        <TableHead>{language === 'ar' ? 'السعر والتحديث' : 'Price & Updated'}</TableHead>
                        {!safeHideFilters.includes('partner') && <TableHead>{t_admin.propertyTable?.partner || 'Partner'}</TableHead>}
                        <TableHead>{language === 'ar' ? 'التوثيق' : 'Verification'}</TableHead>
                        <TableHead>{language === 'ar' ? 'الإتاحة' : 'Availability'}</TableHead>
                        <TableHead>{t_admin.propertyTable?.liveStatus || 'Status'}</TableHead>
                        <TableHead>{t_admin.propertyTable?.actions || 'Actions'}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {items.map(prop => {
                        const isVerified = prop.verificationStatus === 'verified';
                        const availability = prop.availabilityStatus || 'available';
                        const refCode = prop.referenceNumber || prop.id.slice(0, 8);

                        return (
                            <TableRow key={prop.id} className={highlightedId === prop.id ? 'highlight-item bg-amber-50 dark:bg-amber-900/10' : ''}>
                                <TableCell><input type="checkbox" checked={selectedProperties.includes(prop.id)} onChange={() => handleSelect(prop.id)}/></TableCell>
                                <TableCell>
                                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                                        {refCode}
                                    </span>
                                </TableCell>
                                <TableCell><img loading="lazy" decoding="async" src={prop.imageUrl} alt="" className="w-14 h-14 object-cover rounded-md" /></TableCell>
                                <TableCell className="font-medium text-gray-900 dark:text-white max-w-xs">
                                    <div className="truncate">{prop.title?.[language] || prop.title?.en || prop.title?.ar || ''}</div>
                                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                            {getCityBadgeName(prop.cityId)}
                                        </span>
                                        {prop.projectName && (
                                            <span className="text-xs text-amber-600 dark:text-amber-400 truncate">
                                                • {prop.projectName[language] || prop.projectName.en || prop.projectName.ar || ''}
                                            </span>
                                        )}
                                    </div>
                                    {prop.listingStatus === 'draft' && <span className="block text-xs text-amber-600 font-normal mt-0.5">(Draft / Pending Review)</span>}
                                    {renderPeriod(prop)}
                                </TableCell>
                                <TableCell className="text-xs whitespace-nowrap">{prop.type?.[language] || prop.type?.en || ''}</TableCell>
                                <TableCell className="whitespace-nowrap">
                                    <div className="font-semibold text-sm text-gray-900 dark:text-white">{prop.price?.[language] || prop.price?.en || ''}</div>
                                    {prop.priceUpdatedAt && (
                                        <div className="text-[10px] text-gray-400" title={prop.priceUpdatedAt}>
                                            {language === 'ar' ? 'محدث' : 'Updated'}: {new Date(prop.priceUpdatedAt).toLocaleDateString()}
                                        </div>
                                    )}
                                </TableCell>
                                {!safeHideFilters.includes('partner') && <TableCell className="text-xs">{(language === 'ar' ? prop.partnerNameAr : prop.partnerName) || prop.partnerName || '-'}</TableCell>}
                                <TableCell>
                                    <button
                                        type="button"
                                        onClick={() => verificationMutation.mutate({ 
                                            id: prop.id, 
                                            verificationStatus: isVerified ? 'pending' : 'verified' 
                                        })}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                                            isVerified 
                                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 hover:bg-emerald-200' 
                                                : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 hover:bg-amber-200'
                                        }`}
                                        title={isVerified ? 'Click to unverify' : 'Click to verify'}
                                    >
                                        {isVerified ? '✓ موثق' : '⏳ قيد التحقق'}
                                    </button>
                                </TableCell>
                                <TableCell>
                                    <select
                                        value={availability}
                                        onChange={(e) => availabilityMutation.mutate({ 
                                            id: prop.id, 
                                            availabilityStatus: e.target.value as any 
                                        })}
                                        className="text-xs py-1 px-2 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                                    >
                                        <option value="available">{language === 'ar' ? 'متاح' : 'Available'}</option>
                                        <option value="reserved">{language === 'ar' ? 'محجوز' : 'Reserved'}</option>
                                        <option value="sold">{language === 'ar' ? 'تم البيع' : 'Sold'}</option>
                                    </select>
                                </TableCell>
                                <TableCell>
                                    <select
                                        value={prop.listingStatus}
                                        onChange={(e) => {
                                            if (e.target.value === 'active' && isPeriodEnded(prop)) {
                                                openRepublish(prop);
                                                return;
                                            }
                                            mutation.mutate({ id: prop.id, status: e.target.value as any });
                                        }}
                                        className={`text-xs font-semibold py-1 px-2 rounded border border-gray-200 dark:border-gray-700 ${
                                            prop.listingStatus === 'active' ? 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                                            prop.listingStatus === 'draft' ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' :
                                            prop.listingStatus === 'sold' ? 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300' :
                                            'bg-gray-50 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                                        }`}
                                    >
                                        <option value="active">{language === 'ar' ? 'منشور (نشط)' : 'Active (Published)'}</option>
                                        <option value="draft">{language === 'ar' ? 'مسودة' : 'Draft'}</option>
                                        <option value="inactive">{language === 'ar' ? 'مؤرشف' : 'Archived'}</option>
                                        <option value="sold">{language === 'ar' ? 'تم البيع' : 'Sold'}</option>
                                    </select>
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2">
                                        <Link to={`/admin/properties/edit/${prop.id}`}>
                                            <Button variant="link" size="sm">{t_admin.propertyTable.edit}</Button>
                                        </Link>
                                        <Link to={`/properties/${prop.id}`} target="_blank" className="text-xs text-gray-500 hover:text-amber-600 underline">
                                            {language === 'ar' ? 'معاينة' : 'View'}
                                        </Link>
                                        {isPeriodEnded(prop) && (
                                            <Button variant="outline" size="sm" onClick={() => openRepublish(prop)}>
                                                {language === 'ar' ? 'إعادة نشر' : 'Republish'}
                                            </Button>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
    
    const renderCard = (prop: Property) => {
        const isVerified = prop.verificationStatus === 'verified';
        const availability = prop.availabilityStatus || 'available';

        return (
            <Card key={prop.id} className={`overflow-hidden ${selectedProperties.includes(prop.id) ? 'ring-2 ring-amber-500' : ''}`}>
                 <div className="relative">
                    <img loading="lazy" decoding="async" src={prop.imageUrl} alt="" className="w-full h-32 object-cover" />
                    <input type="checkbox" checked={selectedProperties.includes(prop.id)} onChange={() => handleSelect(prop.id)} className="absolute top-2 right-2 h-5 w-5 rounded border-gray-300 text-amber-600 focus:ring-amber-500"/>
                    <div className="absolute bottom-2 left-2 flex gap-1">
                        <StatusBadge status={prop.listingStatus} className="shadow-sm" />
                        {isVerified && (
                            <span className="bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow">
                                ✓ موثق
                            </span>
                        )}
                    </div>
                </div>
                <CardContent className="p-4">
                    <div className="flex justify-between items-start gap-2">
                        <h3 className="font-bold text-gray-900 dark:text-white truncate">{prop.title[language]}</h3>
                        <span className="font-mono text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-gray-600">
                            {prop.referenceNumber || prop.id.slice(0, 6)}
                        </span>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">{(language === 'ar' ? prop.partnerNameAr : prop.partnerName) || prop.partnerName}</p>
                    <p className="font-bold text-amber-600 text-sm mt-1">{prop.price[language]}</p>
                    <div className="text-xs text-gray-400 mt-2 space-y-1">
                        <p className="flex items-center gap-1"><LocationMarkerIcon className="w-3 h-3"/> {prop.address[language]}</p>
                        <p className="flex items-center gap-1"><CalendarIcon className="w-3 h-3"/> {new Date(prop.listingStartDate || 0).toLocaleDateString()}</p>
                    </div>
                    {renderPeriod(prop)}
                </CardContent>
                <div className="p-2 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-200 dark:border-gray-700 flex justify-between gap-2">
                    <Link to={`/admin/properties/edit/${prop.id}`} className="flex-1">
                        <Button variant="ghost" size="sm" className="w-full">{t_admin.propertyTable.edit}</Button>
                    </Link>
                    <Link to={`/properties/${prop.id}`} target="_blank" className="flex-1">
                        <Button variant="outline" size="sm" className="w-full">{language === 'ar' ? 'معاينة' : 'View'}</Button>
                    </Link>
                    {isPeriodEnded(prop) && (
                        <Button variant="outline" size="sm" className="flex-1" onClick={() => openRepublish(prop)}>
                            {language === 'ar' ? 'إعادة نشر' : 'Republish'}
                        </Button>
                    )}
                </div>
            </Card>
        );
    };
    
    const loadingSkeletons = (
        <>
            <div className="hidden lg:block"><TableSkeleton cols={7} rows={5} /></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:hidden">
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-48 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse"></div>)}
            </div>
        </>
    );
    const emptyState = (
        <div className="text-center py-8 text-gray-500">
            {language === 'ar' ? 'لا توجد عقارات مطابقة.' : 'No properties found.'}
        </div>
    );

    if (isError && !propProperties && !fetchedProperties) {
        return <ErrorState onRetry={refetch} />;
    }

    return (
        <div>
            {republishTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
                    <div className="w-full max-w-md rounded-xl bg-white dark:bg-gray-900 p-6 shadow-xl space-y-4">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                            {language === 'ar' ? 'إعادة نشر لمدة جديدة' : 'Republish for a new period'}
                        </h3>
                        <p className="text-sm text-gray-500">{republishTarget.title?.[language] || republishTarget.title?.ar}</p>
                        <div className="grid grid-cols-2 gap-4">
                            <FormField label={language === 'ar' ? 'تاريخ البداية' : 'Start date'} id="republishStart">
                                <input type="date" min={cairoToday()} value={republishStart} onChange={(e) => setRepublishStart(e.target.value)} className={inputClasses} />
                            </FormField>
                            <FormField label={language === 'ar' ? 'تاريخ النهاية' : 'End date'} id="republishEnd">
                                <input type="date" min={addDays(republishStart || cairoToday(), 1)} value={republishEnd} onChange={(e) => setRepublishEnd(e.target.value)} className={inputClasses} />
                            </FormField>
                        </div>
                        {republishError && (
                            <p className="text-sm text-red-600">{listingPeriodErrorMessage(republishError, language === 'ar' ? 'ar' : 'en')}</p>
                        )}
                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="ghost" onClick={() => setRepublishTarget(null)}>{language === 'ar' ? 'إلغاء' : 'Cancel'}</Button>
                            <Button onClick={() => republishMutation.mutate()} isLoading={republishMutation.isPending} disabled={Boolean(republishError)}>
                                {language === 'ar' ? 'إعادة النشر' : 'Republish'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
            {actionToConfirm && selectedProperties.length > 0 && (
                <ConfirmationModal
                    isOpen={!!actionToConfirm}
                    onClose={() => setActionToConfirm(null)}
                    onConfirm={handleBulkAction}
                    title={`${actionToConfirm.charAt(0).toUpperCase() + actionToConfirm.slice(1)} Properties`}
                    message={`Are you sure you want to ${actionToConfirm} ${selectedProperties.length} selected properties?`}
                    confirmText={t_admin.bulkActions[actionToConfirm as 'activate' | 'deactivate' | 'delete']}
                />
            )}
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{propTitle || t_admin.propertiesTitle}</h1>
                    <p className="text-gray-500 dark:text-gray-400">{propSubtitle || t_admin.propertiesSubtitle}</p>
                </div>
                <Link to="/admin/properties/new">
                    <Button>{t.dashboard.addProperty}</Button>
                </Link>
            </div>

            <div className="mb-4 border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
                <div className="flex -mb-px gap-1">
                    {([
                        ['all', language === 'ar' ? 'الكل' : 'All'],
                        ['scheduled', language === 'ar' ? 'مجدول' : 'Scheduled'],
                        ['archived', language === 'ar' ? 'مؤرشف' : 'Archived'],
                    ] as [LifecycleTab, string][]).map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setTab(key)}
                            className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
                                activeTab === key
                                    ? 'border-amber-500 text-amber-600'
                                    : 'border-transparent text-gray-500 hover:text-amber-500'
                            }`}
                        >
                            {label}
                            <span className="ms-2 inline-flex min-w-[1.5rem] justify-center rounded-full bg-gray-100 dark:bg-gray-800 px-1.5 text-xs text-gray-600 dark:text-gray-300">
                                {tabCounts[key]}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
            {!propProperties && (
                <p className="mb-4 text-sm text-gray-500">
                    {language === 'ar' ? 'عقارات الملاك اللي جت من طلبات «أضف عقارك» ليها قسم خاص: ' : 'Owner listings from "add your property" have their own section: '}
                    <Link to="/admin/owner-listings/listings" className="text-amber-600 font-semibold hover:underline">
                        {language === 'ar' ? 'عقارات الملاك' : 'Owner listings'}
                    </Link>
                </p>
            )}

            <div className="mb-4 flex flex-wrap gap-4 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
                {!safeHideFilters.includes('search') && <Input placeholder={t_admin.filter?.search || 'Search...'} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="max-w-sm"/>}
                
                <Select value={filters.status || 'all'} onChange={(e) => updateUrlFilter('status', e.target.value)} className="max-w-xs">
                    <option value="all">{at('All Publication Statuses')}</option>
                    <option value="active">{at('Active (Published)')}</option>
                    <option value="draft">{at('Draft (Under Review)')}</option>
                    <option value="inactive">{at('Inactive')}</option>
                    <option value="sold">{at('Sold')}</option>
                </Select>

                <Select value={filters.verification || 'all'} onChange={(e) => updateUrlFilter('verification', e.target.value)} className="max-w-xs">
                    <option value="all">{language === 'ar' ? 'جميع حالات التوثيق' : 'All Verification'}</option>
                    <option value="verified">{language === 'ar' ? 'موثق فقط' : 'Verified Only'}</option>
                    <option value="pending">{language === 'ar' ? 'قيد التحقق' : 'Pending Verification'}</option>
                </Select>

                <Select value={filters.availability || 'all'} onChange={(e) => updateUrlFilter('availability', e.target.value)} className="max-w-xs">
                    <option value="all">{language === 'ar' ? 'جميع حالات الإتاحة' : 'All Availability'}</option>
                    <option value="available">{language === 'ar' ? 'متاح' : 'Available'}</option>
                    <option value="reserved">{language === 'ar' ? 'محجوز' : 'Reserved'}</option>
                    <option value="sold">{language === 'ar' ? 'تم البيع' : 'Sold'}</option>
                </Select>

                <Select value={filters.type || 'all'} onChange={(e) => updateUrlFilter('type', e.target.value)} className="max-w-xs">
                    <option value="all">{t.propertiesPage.allTypes}</option>
                    {(propertyTypes || []).map(pt => <option key={pt.id} value={pt.en}>{pt[language]}</option>)}
                </Select>
                
                 <Select value={filters.finishing || 'all'} onChange={(e) => updateUrlFilter('finishing', e.target.value)} className="max-w-xs">
                    <option value="all">{t.propertiesPage.allFinishes}</option>
                    {(finishingStatuses || []).map(fs => <option key={fs.id} value={fs.en}>{fs[language]}</option>)}
                </Select>
            </div>

            {selectedProperties.length > 0 && (
                <div className="lg:hidden mb-4 sticky top-16 z-20">
                     {selectedProperties.length > 0 && (
                        <div className="p-3 bg-white dark:bg-gray-800 flex items-center justify-between gap-2 border border-gray-200 dark:border-gray-700 rounded-lg shadow-md animate-fadeIn">
                            <span className="font-semibold text-sm whitespace-nowrap">{selectedProperties.length} selected</span>
                            <div className="flex gap-2">
                                 <Button variant="secondary" size="sm" onClick={() => setActionToConfirm('activate')}>{at('Activate')}</Button>
                                <Button variant="danger" size="sm" onClick={() => setActionToConfirm('delete')}>{at('Delete')}</Button>
                                <Button variant="ghost" size="sm" onClick={() => setSelectedProperties([])} className="text-gray-500">X</Button>
                            </div>
                        </div>
                    )}
                </div>
            )}
            
            {isLoading ? loadingSkeletons : (
                <ResponsiveList 
                    items={paginatedItems}
                    renderTable={renderTable}
                    renderCard={renderCard}
                    emptyState={emptyState}
                />
            )}

            <div className="mt-4">
                <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
            </div>
        </div>
    );
};

export default AdminPropertiesListPage;