
import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useLanguage } from '../../shared/LanguageContext';

const AdminFinishingLayout: React.FC = () => {
    const { language, t } = useLanguage();
    const t_page = t.adminDashboard.finishingManagement;

    const isAr = language === 'ar';
    const tabs = [
        { name: isAr ? 'نظرة عامة' : 'Overview', href: '/admin/platform-finishing', exact: true },
        { name: isAr ? 'الطلبات' : 'Requests', href: '/admin/platform-finishing/requests', exact: false },
        { name: isAr ? 'عروض الأسعار' : 'Quotes', href: '/admin/platform-finishing/quotes', exact: false },
        { name: isAr ? 'الخدمات والفئات' : 'Services & categories', href: '/admin/platform-finishing/services', exact: false },
        { name: isAr ? 'باقات الاشتراك' : 'Subscription plans', href: '/admin/platform-finishing/plans', exact: false },
    ];

    const baseClasses = "px-4 py-3 font-semibold text-sm md:text-md border-b-4 transition-colors duration-200 whitespace-nowrap";
    const activeClasses = "border-amber-500 text-amber-600 bg-amber-50 dark:bg-amber-900/10";
    const inactiveClasses = "border-transparent text-gray-500 dark:text-gray-400 hover:text-amber-500 hover:border-amber-300 hover:bg-gray-50 dark:hover:bg-gray-800";

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                    {t_page.title}
                </h1>
                <p className="text-gray-500 dark:text-gray-400">
                    {t_page.subtitle}
                </p>
            </div>

            <div className="border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
                 <div className="flex -mb-px" dir={language === 'ar' ? 'rtl' : 'ltr'}>
                    {tabs.map(tab => (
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

export default AdminFinishingLayout;
