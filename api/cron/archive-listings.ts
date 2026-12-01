import { neon } from '@neondatabase/serverless';

/**
 * Daily job (vercel.json "crons"): archives listings whose display period ended.
 * Public pages already hide expired listings; this moves them to the archived state so staff
 * see them under "مؤرشف" and can republish them. Idempotent.
 * When CRON_SECRET is set in Vercel, only requests carrying it (Vercel Cron does) are accepted.
 */
export default async function handler(req: any, res: any) {
    const secret = process.env.CRON_SECRET;
    const auth = req.headers?.authorization || req.headers?.Authorization;
    if (secret && auth !== `Bearer ${secret}`) {
        res.statusCode = 401;
        return res.end(JSON.stringify({ error: 'unauthorized' }));
    }

    const connectionString = process.env.NEON_DATABASE_URL;
    if (!connectionString) {
        res.statusCode = 500;
        return res.end(JSON.stringify({ error: 'NEON_DATABASE_URL is required' }));
    }

    try {
        const sql = neon(connectionString);
        const rows = (await sql`select public.archive_expired_listings() as archived`) as Array<{ archived: number }>;
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.statusCode = 200;
        return res.end(JSON.stringify({ archived: Number(rows?.[0]?.archived) || 0 }));
    } catch (error: any) {
        console.error('archive-listings failed:', error?.message || error);
        res.statusCode = 500;
        return res.end(JSON.stringify({ error: 'archive failed' }));
    }
}
