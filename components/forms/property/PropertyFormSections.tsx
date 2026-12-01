import React from 'react';
import type { FilterOption, ListingStatus, Partner, Project } from '../../../types';
import PropertyBasicInfo from './PropertyBasicInfo';
import PropertySpecs from './PropertySpecs';
import PropertyFinancials from './PropertyFinancials';
import PropertyListingPeriod from './PropertyListingPeriod';
import PropertyLocation from './PropertyLocation';
import PropertyMedia from './PropertyMedia';

/**
 * The one property form body. The admin/partner form (PropertyFormPage) and the public
 * "add your property" page both render it, so any field added or changed here appears in both.
 * Must be rendered inside a react-hook-form FormProvider using PropertyFormData field names.
 */
export interface PropertyFormSectionsProps {
    variant: 'staff' | 'public';
    projects?: Project[];
    partnerProjects?: Project[];
    isAdmin?: boolean;
    partners?: Partner[];
    propertyTypes: FilterOption[];
    finishingStatuses: FilterOption[];
    amenities: FilterOption[];
    editingStatus?: ListingStatus | string;
    onOpenMap: () => void;
    mainImage: string;
    galleryImages: string[];
    handleMainImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleGalleryImagesChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    removeGalleryImage: (index: number) => void;
    originalListingStart?: string | null;
    originalListingEnd?: string | null;
    archivedAt?: string | null;
}

const PropertyFormSections: React.FC<PropertyFormSectionsProps> = ({
    variant,
    projects = [],
    partnerProjects = [],
    isAdmin = false,
    partners = [],
    propertyTypes,
    finishingStatuses,
    amenities,
    editingStatus,
    onOpenMap,
    mainImage,
    galleryImages,
    handleMainImageChange,
    handleGalleryImagesChange,
    removeGalleryImage,
    originalListingStart,
    originalListingEnd,
    archivedAt,
}) => (
    <>
        <PropertyBasicInfo
            projects={projects}
            partnerProjects={partnerProjects}
            isAdmin={isAdmin}
            partners={partners}
            variant={variant}
        />

        <PropertySpecs
            propertyTypes={propertyTypes}
            finishingStatuses={finishingStatuses}
            amenities={amenities}
            isAdmin={isAdmin}
            editingStatus={editingStatus}
            variant={variant}
        />

        <PropertyFinancials />

        <PropertyListingPeriod originalStart={originalListingStart} originalEnd={originalListingEnd} archivedAt={archivedAt} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <PropertyLocation onOpenMap={onOpenMap} />
            <PropertyMedia
                mainImage={mainImage}
                galleryImages={galleryImages}
                handleMainImageChange={handleMainImageChange}
                handleGalleryImagesChange={handleGalleryImagesChange}
                removeGalleryImage={removeGalleryImage}
            />
        </div>
    </>
);

export default PropertyFormSections;
