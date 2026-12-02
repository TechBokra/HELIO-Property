import { supabasePublic } from '../lib/supabase';

/**
 * Every public page needs two site_content rows: the main content and the banners.
 * They are read together in one request; whichever service asks first starts it and
 * the other joins the same request.
 */
type Rows = { main_content?: unknown; banners?: unknown };

let inFlight: Promise<{ rows: Rows; error: any }> | null = null;

export const fetchPublicSiteContentRows = (): Promise<{ rows: Rows; error: any }> => {
    if (!inFlight) {
        inFlight = Promise.resolve(
            supabasePublic.from('site_content').select('key,content').in('key', ['main_content', 'banners'])
        )
            .then(({ data, error }: { data: any[] | null; error: any }) => {
                const rows: Rows = {};
                (data || []).forEach((r: { key: string; content: unknown }) => {
                    if (r.key === 'main_content' || r.key === 'banners') rows[r.key] = r.content;
                });
                return { rows, error };
            })
            .catch((error: unknown) => ({ rows: {}, error }))
            .finally(() => {
                inFlight = null;
            });
    }
    return inFlight;
};
