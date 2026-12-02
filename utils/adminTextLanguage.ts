/**
 * The current site language, kept outside React so plain functions (the admin text
 * dictionary) can read it during render. Tiny on purpose: the site's language provider
 * imports it, so it ships to every visitor, while the dictionary loads with the dashboard.
 */
let currentLanguage: 'ar' | 'en' = 'ar';

export const setAdminTextLanguage = (lang: 'ar' | 'en') => {
    currentLanguage = lang;
};

export const getAdminTextLanguage = () => currentLanguage;
