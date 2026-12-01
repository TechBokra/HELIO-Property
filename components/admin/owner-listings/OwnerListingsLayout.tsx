import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useLanguage } from '../../shared/LanguageContext';

/** Dedicated admin section for listings submitted by owners through "add your property". */
const OwnerListingsLayout: React.FC = () => {
    const { language } = useLanguage();
    const ar = language === 'ar';

    const tabs = [
        { name: ar ? 'لوحة المتابعة' : 'Overview', href: '/admin/owner-listings', exact: true },
        { name: ar ? 'طلبات الإضافة' : 'Requests', href: '/admin/owner-listings/requests', exact: false },
        { name: ar ? 'العقارات المعروضة' : 'Listings', href: '/admin/owner-listings/listings', exact: false },
    ];

    const baseClasses = 'px-4 py-3 font-semibold text-sm md:text-md border-b-4 transition-colors duration-200 whitespace-nowrap';
    const activeClasses = 'border-amber-500 text-amber-600 bg-amber-50 dark:bg-amber-900/10';
    const inactiveClasses = 'border-transparent text-gray-500 dark:text-gray-400 hover:text-amber-500 hover:border-amber-300 hover:bg-gray-50 dark:hover:bg-gray-800';

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">{ar ? 'عقارات الملاك' : 'Owner listings'}</h1>
                <p className="text-gray-500 dark:text-gray-400">
                    {ar
                        ? 'طلبات «أضف عقارك» من الملاك، والعقارات اللي اتنشرت منها، ومدد عرضها وأرشفتها وإعادة نشرها.'
                        : 'Owner "add your property" requests, the listings published from them, and their display periods.'}
                </p>
            </div>

            <div className="border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
                <div className="flex -mb-px" dir={ar ? 'rtl' : 'ltr'}>
                    {tabs.map((tab) => (
                        <NavLink
                            key={tab.href}
                            to={tab.href}
                            end={tab.exact}
                            className={({ isActive }) => `${baseClasses} ${isActive ? activeClasses : inactiveClasses}`}
                        >
                            {tab.name}
                        </NavLink>
                    ))}
                </div>
            </div>

            <div className="min-h-[500px]">
                <Outlet />
            </div>
        </div>
    );
};

export default OwnerListingsLayout;
