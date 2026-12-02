
import { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import ScrollToTop from './components/shared/ScrollToTop';
import ProtectedRoute from './components/auth/ProtectedRoute';
import { Permission } from './types';
import ToastContainer from './components/shared/ToastContainer';
import BackToTopButton from './components/shared/BackToTopButton';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { useLanguage } from './components/shared/LanguageContext';
import LoadingFallback from './components/shared/LoadingFallback';
import { useAuthStore } from './store/useAuthStore';
import { useCityStore } from './store/useCityStore';
import { initAttribution } from './utils/attribution';

// --- Layouts ---
import PublicLayout from './components/shared/PublicLayout';
const DashboardLayout = lazy(() => import('./components/shared/DashboardLayout'));
const UserDashboardLayout = lazy(() => import('./components/user-dashboard/UserDashboardLayout'));

// --- Route Groups (Lazy Loaded) ---
const PartnerRoutes = lazy(() => import('./components/partner-dashboard/PartnerRoutes'));
const AdminRoutes = lazy(() => import('./components/admin/AdminRoutes'));


// --- Customer Dashboard Pages (Lazy Loaded) ---
const UserDashboardHomePage = lazy(() => import('./components/user-dashboard/UserDashboardHomePage'));
const UserRequestsPage = lazy(() => import('./components/user-dashboard/UserRequestsPage'));
const UserProfilePage = lazy(() => import('./components/user-dashboard/UserProfilePage'));
const UserFavoritesPage = lazy(() => import('./components/user-dashboard/UserFavoritesPage'));

// --- Public Pages (Lazy Loaded) ---
const HomePage = lazy(() => import('./components/home/HomePage'));
const OnlyPropertyHubPage = lazy(() => import('./components/hub/OnlyPropertyHubPage'));
const PropertiesPage = lazy(() => import('./components/properties/PropertiesPage'));
const ProjectsPage = lazy(() => import('./components/projects/ProjectsPage'));
const PropertyDetailsPage = lazy(() => import('./components/properties/PropertyDetailsPage'));
const ProjectDetailsPage = lazy(() => import('./components/projects/ProjectDetailsPage'));
const FinishingPage = lazy(() => import('./components/finishing/FinishingPage'));
const DecorationsPage = lazy(() => import('./components/decorations/DecorationsPage'));
const ContactPage = lazy(() => import('./components/contact/ContactPage'));
const FavoritesPage = lazy(() => import('./components/favorites/FavoritesPage'));
const PartnerProfilePage = lazy(() => import('./components/partners/PartnerProfilePage'));
const AddPropertyPage = lazy(() => import('./components/forms/AddPropertyPage'));
const ServiceRequestPage = lazy(() => import('./components/forms/ServiceRequestPage'));
const LoginPage = lazy(() => import('./components/auth/LoginPage'));
const RegisterPage = lazy(() => import('./components/auth/RegisterPage'));
const PaymentPage = lazy(() => import('./components/finance/PaymentPage'));
const PrivacyPolicyPage = lazy(() => import('./components/legal/PrivacyPolicyPage'));
const TermsOfUsePage = lazy(() => import('./components/legal/TermsOfUsePage'));
const NotFoundPage = lazy(() => import('./components/shared/NotFoundPage'));


const App = () => {
    const { t } = useLanguage();
    const initializeAuth = useAuthStore(state => state.initialize);
    const portalMode = useCityStore(state => state.portalMode);
    const loadCities = useCityStore(state => state.loadCities);
    const syncFromLocation = useCityStore(state => state.syncFromLocation);

    useEffect(() => {
        initializeAuth();
        initAttribution();
        syncFromLocation();
        loadCities().catch(() => {});
    }, [initializeAuth, loadCities, syncFromLocation]);

    return (
        <div>
            <ScrollToTop />
            <Suspense fallback={<LoadingFallback />}>
                <Routes>
                    {/* ================================================================== */}
                    {/*                     Protected Customer Dashboard                   */}
                    {/* ================================================================== */}
                    <Route
                        path="/my-dashboard/*"
                        element={
                            <ProtectedRoute permission={Permission.VIEW_CUSTOMER_DASHBOARD}>
                                <UserDashboardLayout />
                            </ProtectedRoute>
                        }
                    >
                        <Route index element={<UserDashboardHomePage />} />
                        <Route path="requests" element={<UserRequestsPage />} />
                        <Route path="profile" element={<UserProfilePage />} />
                        <Route path="favorites" element={<UserFavoritesPage />} />
                        <Route path="*" element={<Navigate to="/my-dashboard" replace />} />
                    </Route>

                    {/* ================================================================== */}
                    {/*                        Protected Partner Dashboard                   */}
                    {/* ================================================================== */}
                    <Route
                        path="/dashboard/*"
                        element={
                            <ProtectedRoute permission={Permission.VIEW_PARTNER_DASHBOARD}>
                                <DashboardLayout navSet="partner" pageTitle={t.dashboard.title} />
                            </ProtectedRoute>
                        }
                    >
                        <Route path="*" element={<PartnerRoutes />} />
                    </Route>

                    {/* ================================================================== */}
                    {/*                   Protected Super Admin Dashboard                  */}
                    {/* ================================================================== */}
                    <Route
                        path="/admin/*"
                        element={
                            <ProtectedRoute permission={Permission.VIEW_ADMIN_DASHBOARD}>
                                <DashboardLayout navSet="admin" pageTitle={t.adminDashboard.title} />
                            </ProtectedRoute>
                        }
                    >
                        <Route path="*" element={<AdminRoutes />} />
                    </Route>

                    {/* ================================================================== */}
                    {/*                       Public Routes & Catch-all                    */}
                    {/* ================================================================== */}
                    <Route path="/" element={<PublicLayout />}>
                        <Route index element={portalMode === 'hub' ? <OnlyPropertyHubPage /> : <HomePage />} />
                        <Route path="hub" element={<OnlyPropertyHubPage />} />
                        <Route path="properties" element={<PropertiesPage />} />
                        <Route path="projects" element={<ProjectsPage />} />
                        <Route path="properties/:propertyId" element={<PropertyDetailsPage />} />
                        <Route path="projects/:projectId" element={<ProjectDetailsPage />} />
                        <Route path="finishing" element={<FinishingPage />} />
                        <Route path="decorations" element={<DecorationsPage />} />
                        <Route path="contact" element={<ContactPage />} />
                        <Route path="favorites" element={<FavoritesPage />} />
                        <Route path="partners/:partnerId" element={<PartnerProfilePage />} />
                        <Route path="add-property" element={<AddPropertyPage />} />
                        <Route path="privacy-policy" element={<PrivacyPolicyPage />} />
                        <Route path="terms-of-use" element={<TermsOfUsePage />} />
                        <Route path="request-service" element={<ServiceRequestPage />} />
                        <Route path="login" element={<LoginPage />} />
                        <Route path="register" element={<RegisterPage />} />
                        <Route path="payment" element={<PaymentPage />} />
                        <Route path="*" element={<NotFoundPage />} />
                    </Route>
                </Routes>
            </Suspense>
            <ToastContainer />
            <BackToTopButton />
            {/* Real-visitor speed measurements (Vercel Speed Insights). Sends nothing on
                localhost; on Vercel it reports only once enabled in the project settings. */}
            <SpeedInsights />
        </div>
    );
};

export default App;
