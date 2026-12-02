
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App';
import { ToastProvider } from './components/shared/ToastContext';
import { LanguageProvider, getInitialLanguage } from './components/shared/LanguageContext';
import { loadTranslations } from './data/translations';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import ErrorBoundary from './components/shared/ErrorBoundary';
import { ThemeProvider } from './components/shared/ThemeContext';
import './index.css'; // Ensure CSS is imported

const rootElement = document.getElementById('root');
if (!rootElement) {
    throw new Error('Could not find root element to mount to');
}

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            // Up to 3 retries with backoff (1s, 2s, 4s): the first request after the database
            // wakes up, or right after sign-in while the session is being set up, can fail.
            retry: 3,
            retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
            // Re-try queries that ended in error when the user returns to the tab.
            refetchOnWindowFocus: (query) => query.state.status === 'error',
            staleTime: 1000 * 60 * 5, // 5 minutes fresh
            gcTime: 1000 * 60 * 15,    // 15 minutes in memory cache
            throwOnError: false,
        },
        mutations: {
            retry: 0,
        }
    }
});

// Determine which router to use based on the hostname.
// Use BrowserRouter for Vercel/Production for clean URLs.
// Use HashRouter for local preview/development to prevent routing errors.
const isProduction = window.location.hostname.includes('vercel.app') || window.location.hostname.includes('onlyhelio.com');
const Router = isProduction ? BrowserRouter : HashRouter;

const root = createRoot(rootElement);
const renderApp = () => root.render(
    <ErrorBoundary>
        <Router>
            <QueryClientProvider client={queryClient}>
                <ThemeProvider>
                    <ToastProvider>
                        <LanguageProvider>
                            <App />
                        </LanguageProvider>
                    </ToastProvider>
                </ThemeProvider>
                {process.env.NODE_ENV === 'development' && <ReactQueryDevtools initialIsOpen={false} />}
            </QueryClientProvider>
        </Router>
    </ErrorBoundary>
);

// Load only the visitor's language before the first render; the other loads on switch.
// One retry covers a dropped request; Arabic is the last resort so the site always opens.
const initialLanguage = getInitialLanguage();
loadTranslations(initialLanguage)
    .catch(() => loadTranslations(initialLanguage))
    .catch(() => loadTranslations('ar'))
    .then(renderApp, renderApp);
