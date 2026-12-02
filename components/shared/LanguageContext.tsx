
import React, { createContext, useState, useEffect, useContext, ReactNode, useCallback, useMemo } from 'react';
import type { Language } from '../../types';
import { loadTranslations, getLoadedTranslations } from '../../data/translations';
import { setAdminTextLanguage } from '../../utils/adminTextLanguage';

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: any; // Represents the loaded translation object for the current language
}

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

/** The starting language: the visitor's saved choice, else Arabic. */
export const getInitialLanguage = (): Language => {
    try {
        const savedLang = localStorage.getItem('onlyhelio-lang');
        return savedLang === 'en' || savedLang === 'ar' ? savedLang : 'ar';
    } catch {
        return 'ar';
    }
};

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    // index.tsx loads this language's text before rendering, so it is ready here.
    const [language, setLanguageState] = useState<Language>(() =>
        getLoadedTranslations(getInitialLanguage()) ? getInitialLanguage() : (getLoadedTranslations('ar') ? 'ar' : 'en')
    );

    // Keep plain-function admin text in step with the chosen language (read during render).
    setAdminTextLanguage(language);

    useEffect(() => {
        document.documentElement.lang = language;
        document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
        try {
            localStorage.setItem('onlyhelio-lang', language);
        } catch (error) {
            console.error("Failed to save language to localStorage", error);
        }
    }, [language]);

    // Switch once the other language's text has arrived (a quick, one-time download).
    const setLanguage = useCallback((lang: Language) => {
        if (getLoadedTranslations(lang)) {
            setLanguageState(lang);
            return;
        }
        loadTranslations(lang)
            .then(() => setLanguageState(lang))
            .catch((error) => console.error('Could not load language', lang, error));
    }, []);

    const value = useMemo(() => ({ 
        language, 
        setLanguage, 
        t: getLoadedTranslations(language)
    }), [language, setLanguage]);

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
};

export const PreviewLanguageProvider: React.FC<{
    language: Language;
    onChangeLanguage?: (lang: Language) => void;
    children: ReactNode;
}> = ({ language, onChangeLanguage, children }) => {
    // The previewed language may not be loaded yet: show the loaded one until it arrives.
    const [, setReady] = useState(0);
    useEffect(() => {
        if (!getLoadedTranslations(language)) loadTranslations(language).then(() => setReady((n) => n + 1)).catch(() => {});
    }, [language]);
    const t = getLoadedTranslations(language) || getLoadedTranslations(language === 'ar' ? 'en' : 'ar');
    const value = useMemo(
        () => ({
            language,
            setLanguage: onChangeLanguage || (() => {}),
            t,
        }),
        [language, onChangeLanguage, t]
    );

    return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextType => {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
};
