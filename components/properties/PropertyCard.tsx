import { useMemo, memo, MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { BedIcon, BathIcon, AreaIcon, HeartIcon, HeartIconSolid, FloorIcon, CompoundIcon, WalletIcon, BanknotesIcon } from '../ui/Icons';
import type { Property } from '../../types';
import { useFavorites } from '../shared/FavoritesContext';
import { isCommercial } from '../../utils/propertyUtils';
import { useToast } from '../shared/ToastContext';
import { useLanguage } from '../shared/LanguageContext';
import { Card, CardContent } from '../ui/Card';
import { getResponsiveImageSources } from '../../utils/imageUtils';
import { formatDisplayDate } from '../../utils/listingPeriod';

type PropertyCardProps = Property;

const PropertyCard = memo<PropertyCardProps>((props) => {
  const { language, t } = useLanguage();
  const {
    id,
    imageUrl,
    imageUrl_small,
    imageUrl_medium,
    imageUrl_large,
    status,
    price,
    priceNumeric,
    pricePerMeter,
    title,
    beds,
    baths,
    area,
    floor,
    type,
    finishingStatus,
    isInCompound,
    partnerId,
    partnerName: partnerNameEn,
    partnerNameAr,
    installmentsAvailable,
    realEstateFinanceAvailable,
    projectId,
    projectName,
    verificationStatus,
    verifiedAt,
    priceUpdatedAt,
  } = props;
  const { isFavorite, toggleFavorite } = useFavorites();
  const { showToast } = useToast();
  const isForSale = status.en === 'For Sale';
  const isFav = isFavorite(id, 'property');
  const isCommercialProp = isCommercial(props);

  const partnerName = (language === 'ar' ? partnerNameAr : undefined) || partnerNameEn;
  const localizedTitle = title?.[language] || title?.ar || title?.en || '';
  const localizedStatus = status?.[language] || status?.ar || status?.en || '';
  const localizedPrice = price?.[language] || price?.ar || price?.en || '';
  const localizedFinishing = finishingStatus?.[language] || finishingStatus?.ar || finishingStatus?.en || '';

  const responsiveImage = useMemo(() => {
    return getResponsiveImageSources(imageUrl_large || imageUrl || imageUrl_medium || imageUrl_small);
  }, [imageUrl, imageUrl_large, imageUrl_medium, imageUrl_small]);

  const handleFavoriteClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(id, 'property');
    if (!isFav) {
        showToast(t.favoritesPage.addedToFavorites, 'success');
    } else {
        showToast(t.favoritesPage.removedFromFavorites, 'success');
    }
  };

  const displayPricePerMeter = useMemo(() => {
      if (pricePerMeter?.[language]) {
          return pricePerMeter[language];
      }
      if (status?.en === 'For Sale' && priceNumeric && area && area > 0) {
          const perMeter = Math.round(priceNumeric / area);
          if (language === 'ar') {
              return `${perMeter.toLocaleString('ar-EG')} ج.م/م²`;
          }
          return `EGP ${perMeter.toLocaleString('en-US')}/m²`;
      }
      return null;
  }, [pricePerMeter, status, priceNumeric, area, language]);


  return (
    <Card className="relative transform hover:-translate-y-2 transition-transform duration-300 group h-full flex flex-col overflow-hidden p-0">
        {/* Main Stretched Link for the entire card click */}
        <Link 
            to={`/properties/${id}`} 
            className="absolute inset-0 z-0 focus:outline-none focus:ring-2 focus:ring-amber-500 rounded-lg"
            aria-label={`${localizedTitle} - ${t.propertyCard.viewProject}`}
        >
            <span className="sr-only">{language === 'ar' ? 'عرض التفاصيل' : 'View details'}</span>
        </Link>

        <div className="relative watermarked z-0">
            <picture>
                {responsiveImage.srcSetWebp && (
                    <source
                        type="image/webp"
                        srcSet={responsiveImage.srcSetWebp}
                        sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 22vw"
                    />
                )}
                <img 
                    src={responsiveImage.src}
                    srcSet={responsiveImage.srcSet}
                    sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 22vw"
                    alt={localizedTitle} 
                    className="w-full h-56 object-cover disable-image-interaction"
                    onContextMenu={(e) => e.preventDefault()}
                    loading="lazy"
                    decoding="async"
                />
            </picture>
          <div className="absolute top-4 left-4 z-10 flex flex-wrap items-center gap-1.5">
            <span className="text-white font-semibold px-2.5 py-1 rounded-md text-xs shadow-sm" style={{ backgroundColor: isForSale ? '#16a34a' : '#0284c7' }}>
              {localizedStatus}
            </span>
            {props.availabilityStatus === 'sold' ? (
              <span className="bg-red-600 text-white font-bold px-2 py-1 rounded-md text-xs shadow-sm">
                {language === 'ar' ? 'تم البيع' : 'Sold'}
              </span>
            ) : props.availabilityStatus === 'reserved' ? (
              <span className="bg-amber-600 text-white font-bold px-2 py-1 rounded-md text-xs shadow-sm">
                {language === 'ar' ? 'محجوز' : 'Reserved'}
              </span>
            ) : null}
            {verificationStatus === 'verified' && (
              <span className="bg-emerald-600/95 text-white font-medium px-2 py-1 rounded-md text-xs shadow-sm flex items-center gap-1">
                <span>✓</span> {language === 'ar' ? 'معتمد' : 'Verified'}
              </span>
            )}
          </div>
           {isInCompound && (
             <span className={`absolute top-4 ${language === 'ar' ? 'left-24' : 'right-4'} p-2 rounded-full bg-black/50 z-10`} title={t.propertiesPage.inCompound}>
                <CompoundIcon className="w-5 h-5 text-white" />
             </span>
           )}
          <div className={`absolute top-14 ${language === 'ar' ? 'right-4' : 'left-4'} flex flex-col gap-2 items-center z-20`}>
            <button
              onClick={handleFavoriteClick}
              className="p-2 rounded-full bg-black/50 hover:bg-black/75 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400"
              aria-label={isFav ? t.favoritesPage.removeFromFavorites : t.favoritesPage.addToFavorites}
            >
              {isFav ? (
                <HeartIconSolid className="w-6 h-6 text-red-500" />
              ) : (
                <HeartIcon className="w-6 h-6 text-white" />
              )}
            </button>
            {installmentsAvailable && isForSale && (
                <div className="p-2 rounded-full bg-black/50" title={t.propertiesPage.installments}>
                    <WalletIcon className="w-6 h-6 text-white" />
                </div>
            )}
             {realEstateFinanceAvailable && isForSale && (
                <div className="p-2 rounded-full bg-black/50" title={t.propertiesPage.realEstateFinance}>
                    <BanknotesIcon className="w-6 h-6 text-white" />
                </div>
            )}
          </div>
        </div>
        <CardContent className="p-5 flex flex-col flex-grow relative z-10 pointer-events-none">
          <p className="text-2xl font-bold text-amber-500 mb-1">{localizedPrice}</p>
          {displayPricePerMeter && (
            <p className="text-sm text-gray-500 mb-2">{displayPricePerMeter}</p>
          )}
          <h3 className="text-lg font-bold text-gray-900 truncate mb-1 group-hover:text-amber-500 transition-colors">{localizedTitle}</h3>
          
          <div className="flex items-center justify-between text-xs text-gray-500 mb-3">
              {finishingStatus && (
                <span className="bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">{localizedFinishing}</span>
              )}
              {verifiedAt && (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1" title={language === 'ar' ? 'تاريخ التحقق من العقار' : 'Verification Date'}>
                  <span>●</span> {language === 'ar' ? `محدث: ${formatDisplayDate(verifiedAt, language)}` : `Verified: ${formatDisplayDate(verifiedAt, language)}`}
                </span>
              )}
          </div>
          
          <div className="text-sm text-gray-500 mb-4 flex-grow">
            {partnerName && partnerId !== 'individual-listings' ? (
                <p className="pointer-events-auto">
                    {t.propertyCard.by}{' '}
                    <Link to={`/partners/${partnerId}`} className="font-semibold text-gray-700 hover:text-amber-500 hover:underline relative z-20">
                        {partnerName}
                    </Link>
                </p>
            ) : partnerName ? (
                 <p>{t.propertyCard.by} {partnerName}</p>
            ) : null}

            {projectName && projectId && (
                <p className="pointer-events-auto">
                    <Link to={`/projects/${projectId}`} className="text-amber-600 hover:underline text-xs relative z-20">
                        {t.propertyCard.viewProject}
                    </Link>
                </p>
            )}
          </div>

          <div className="flex justify-around items-center text-gray-500 border-t border-gray-200 pt-4 mt-auto">
            {!isCommercialProp && (
                <>
                    <div className="flex items-center gap-2" title={`${beds} ${t.propertyCard.beds}`}>
                        <BedIcon className="w-5 h-5 text-gray-400" />
                        <span className="text-sm font-medium">{beds}</span>
                    </div>
                    <div className="flex items-center gap-2" title={`${baths} ${t.propertyCard.baths}`}>
                        <BathIcon className="w-5 h-5 text-gray-400" />
                        <span className="text-sm font-medium">{baths}</span>
                    </div>
                </>
            )}
            <div className="flex items-center gap-2" title={`${area} ${t.propertyCard.area}`}>
                <AreaIcon className="w-5 h-5 text-gray-400" />
                <span className="text-sm font-medium">{area} {t.propertyCard.area}</span>
            </div>
            {floor !== undefined && floor !== null && (type.en === 'Apartment' || type.en === 'Commercial') && (
                 <div className="flex items-center gap-2" title={`${floor} ${t.propertyCard.floor}`}>
                    <FloorIcon className="w-5 h-5 text-gray-400" />
                    <span className="text-sm font-medium">{floor}</span>
                </div>
            )}
          </div>
        </CardContent>
    </Card>
  );
});
PropertyCard.displayName = 'PropertyCard';
export default PropertyCard;