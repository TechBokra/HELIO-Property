import { NeonPostgrestClient, fetchWithToken } from '@neon/postgrest-js';
import type { NeonAuth } from './neonAuthClient';

/**
 * Database + auth client (Neon: Managed Better Auth + Data API).
 *
 * The export names stay `supabase` / `supabasePublic` on purpose: Neon's client is
 * API-compatible with supabase-js (`from()`, `rpc()`, `auth.signInWithPassword()`, ...),
 * so the 50+ service files keep working unchanged.
 *
 * In the deployed site every call goes through the site's own domain (vercel.json
 * rewrites /neon/auth/* and /neon/rest/* to Neon). That keeps the session cookie
 * first-party, so sign-in also works in Safari and incognito windows, which block
 * third-party cookies. Local development talks to Neon directly.
 */

export const NEON_AUTH_URL = 'https://ep-red-thunder-bgarx58x.neonauth.c-9.eu-central-1.aws.neon.tech/helio/auth';
export const NEON_DATA_API_URL = 'https://ep-red-thunder-bgarx58x.apirest.c-9.eu-central-1.aws.neon.tech/helio/rest/v1';

const getEnv = (key: string): string | undefined => {
    try {
        if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
            return import.meta.env[key];
        }
    } catch {}
    try {
        if (typeof process !== 'undefined' && process.env && process.env[key]) {
            return process.env[key];
        }
    } catch {}
    return undefined;
};

const isLocalHost = (host: string) =>
    host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local');

export const resolveNeonUrls = (): { authUrl: string; dataApiUrl: string } => {
    const direct = { authUrl: NEON_AUTH_URL, dataApiUrl: NEON_DATA_API_URL };
    try {
        if (typeof window === 'undefined' || !window.location) return direct;
        if (getEnv('VITE_NEON_DIRECT') === 'true') return direct;
        if (!/^https?:$/.test(window.location.protocol)) return direct;
        if (isLocalHost(window.location.hostname)) return direct;
        const origin = window.location.origin;
        return { authUrl: `${origin}/neon/auth`, dataApiUrl: `${origin}/neon/rest/v1` };
    } catch {
        return direct;
    }
};

const { authUrl, dataApiUrl } = resolveNeonUrls();

/*
 * Data reads need a short-lived token: a visitor's anonymous token, or the signed-in user's.
 * The full auth client (Better Auth, ~160 KB) is only needed to sign in/up/out or to manage a
 * live session, so it loads on demand. Anonymous visitors get their token with one small
 * request and never download it. Once loaded, the full client is the only token source.
 */
let authPromise: Promise<NeonAuth> | null = null;
let authReady: NeonAuth | null = null;

/** True once the full auth client is in use: someone is signed in or signing in. */
export const isAuthClientLoaded = (): boolean => authReady !== null;

export const loadAuth = (): Promise<NeonAuth> => {
    if (!authPromise) {
        authPromise = import('./neonAuthClient').then(({ createNeonAuth }) => {
            authReady = createNeonAuth(authUrl);
            return authReady;
        });
        authPromise.catch(() => {
            authPromise = null;
        });
    }
    return authPromise;
};

/** Whether this browser had a signed-in session when the page loaded (checked once). */
let sessionProbe: Promise<'none' | 'user' | 'unknown'> | null = null;
const probeSession = () => {
    if (!sessionProbe) {
        sessionProbe = fetch(`${authUrl}/get-session`, { credentials: 'include', headers: { accept: 'application/json' } })
            .then(async (res) => {
                if (!res.ok) return 'unknown' as const;
                const body = await res.json().catch(() => null);
                return body?.user ? ('user' as const) : ('none' as const);
            })
            .catch(() => 'unknown' as const);
    }
    return sessionProbe;
};

const jwtExpiryMs = (jwt: string): number => {
    try {
        const payload = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return typeof payload.exp === 'number' ? payload.exp * 1000 : 0;
    } catch {
        return 0;
    }
};

let anonToken: { token: string; expiresAt: number } | null = null;
let anonInFlight: Promise<string | null> | null = null;
const getAnonymousToken = (): Promise<string | null> => {
    if (anonToken && Date.now() < anonToken.expiresAt - 30_000) return Promise.resolve(anonToken.token);
    if (!anonInFlight) {
        anonInFlight = fetch(`${authUrl}/token/anonymous`, { credentials: 'include', headers: { accept: 'application/json' } })
            .then(async (res) => {
                if (!res.ok) return null;
                const body = await res.json().catch(() => null);
                const token: string | undefined = body?.token;
                if (!token) return null;
                anonToken = { token, expiresAt: jwtExpiryMs(token) || Date.now() + 60_000 };
                return token;
            })
            .catch(() => null)
            .finally(() => {
                anonInFlight = null;
            });
    }
    return anonInFlight;
};

const getAccessToken = async (): Promise<string | null> => {
    if (authReady) return authReady.getJWTToken();
    const state = await probeSession();
    // A signed-in user (or an unclear answer): use the full client, exactly as before.
    if (state !== 'none') return (await loadAuth()).getJWTToken();
    return getAnonymousToken();
};

type AuthApi = NeonAuth['adapter'];

/**
 * `supabase.auth` with the same methods as before, backed by the on-demand client.
 * getSession() answers "no session" for a visitor without loading anything; every other
 * call (sign in/up/out, listeners, user updates) loads the full client first.
 */
const createLazyAuth = (): AuthApi => {
    const target: Record<string | symbol, unknown> = {};
    return new Proxy(target, {
        get(obj, prop) {
            // Tests replace methods by assignment; keep whatever was set directly.
            if (prop in obj) return obj[prop];
            if (prop === 'then') return undefined;
            if (prop === 'getSession') {
                return async (...args: unknown[]) => {
                    if (!authReady && (await probeSession()) === 'none') {
                        return { data: { session: null }, error: null };
                    }
                    const auth = await loadAuth();
                    return (auth.adapter as any).getSession(...args);
                };
            }
            if (prop === 'onAuthStateChange') {
                return (...args: unknown[]) => {
                    let inner: { unsubscribe: () => void } | null = null;
                    let cancelled = false;
                    loadAuth().then((auth) => {
                        if (cancelled) return;
                        inner = (auth.adapter as any).onAuthStateChange(...args)?.data?.subscription ?? null;
                    }).catch(() => {});
                    return {
                        data: {
                            subscription: {
                                unsubscribe: () => {
                                    cancelled = true;
                                    inner?.unsubscribe();
                                },
                            },
                        },
                    };
                };
            }
            return async (...args: unknown[]) => {
                const auth = await loadAuth();
                const fn = (auth.adapter as any)[prop];
                if (typeof fn !== 'function') return fn;
                return fn.apply(auth.adapter, args);
            };
        },
    }) as unknown as AuthApi;
};

class NeonDataClient extends NeonPostgrestClient {
    auth: AuthApi;
    constructor() {
        super({ dataApiUrl, options: { global: { fetch: fetchWithToken(getAccessToken) } } });
        this.auth = createLazyAuth();
    }
}

export const supabase = new NeonDataClient();

/**
 * Public marketplace reads. Same token source and session cookie as `supabase`; kept as its
 * own instance so callers (and tests) can tell public reads apart.
 */
export const supabasePublic = new NeonDataClient();

/**
 * Returns `candidate` only when it is a real database client. Service functions are often
 * passed straight to React Query as `queryFn`, which calls them with a QueryFunctionContext
 * whose `client` is the QueryClient (no `.from`), so a naive `options?.client || fallback`
 * picks the wrong object and every query fails with "x.from is not a function".
 */
export const resolveDbClient = <T>(candidate: unknown, fallback: T): T =>
    candidate && typeof (candidate as { from?: unknown }).from === 'function' ? (candidate as T) : fallback;
