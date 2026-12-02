import type { Language } from '../types';

/**
 * Site text, loaded one language at a time. A visitor downloads only the language they
 * use; the other one loads when they switch (or when an admin previews it). index.tsx
 * loads the starting language before the first render, so `t` is never empty.
 */
type Translations = typeof import('../locales/ar/index').ar;

const loaded: Partial<Record<Language, Translations>> = {};
const inFlight: Partial<Record<Language, Promise<Translations>>> = {};

export const loadTranslations = (lang: Language): Promise<Translations> => {
    if (loaded[lang]) return Promise.resolve(loaded[lang]!);
    if (!inFlight[lang]) {
        inFlight[lang] = (lang === 'en'
            ? import('../locales/en/index').then((m) => m.en as unknown as Translations)
            : import('../locales/ar/index').then((m) => m.ar)
        ).then((t) => {
            loaded[lang] = t;
            return t;
        }).finally(() => {
            delete inFlight[lang];
        });
    }
    return inFlight[lang]!;
};

/** The text for a language that has already loaded, else undefined. */
export const getLoadedTranslations = (lang: Language): Translations | undefined => loaded[lang];
