/**
 * Same-origin proxy for Neon Auth (Managed Better Auth).
 *
 * Why not a plain vercel.json rewrite: Vercel adds `X-Forwarded-Host: <our domain>` to
 * proxied requests and Neon Auth rejects those with 400 "Invalid hostname header".
 * This function forwards the request without the forwarding headers, and passes the
 * session cookie back so it stays first-party on our domain (works in Safari and
 * incognito, which block third-party cookies).
 *
 * vercel.json rewrites /neon/auth/:path* -> /api/neon-auth?__path=:path*
 */

const NEON_AUTH_URL =
    process.env.NEON_AUTH_URL ||
    'https://ep-red-thunder-bgarx58x.neonauth.c-9.eu-central-1.aws.neon.tech/helio/auth';

const FORWARD_REQUEST_HEADERS = [
    'accept',
    'accept-language',
    'authorization',
    'content-type',
    'cookie',
    'origin',
    'referer',
    'user-agent',
];

const DROP_RESPONSE_HEADERS = new Set([
    'content-encoding',
    'content-length',
    'transfer-encoding',
    'connection',
    'set-cookie',
    // CORS headers are irrelevant for a same-origin response.
    'access-control-allow-origin',
    'access-control-allow-credentials',
    'access-control-allow-headers',
    'access-control-allow-methods',
    'access-control-expose-headers',
]);

const SAFE_PATH = /^[A-Za-z0-9._\-\/]*$/;

export const buildUpstreamUrl = (requestUrl: string): string | null => {
    const url = new URL(requestUrl);
    const path = (url.searchParams.get('__path') || '').replace(/^\/+/, '');
    if (!SAFE_PATH.test(path) || path.split('/').includes('..')) return null;
    url.searchParams.delete('__path');
    const query = url.searchParams.toString();
    return `${NEON_AUTH_URL.replace(/\/+$/, '')}/${path}${query ? `?${query}` : ''}`;
};

export async function proxyNeonAuth(request: Request): Promise<Response> {
    const upstreamUrl = buildUpstreamUrl(request.url);
    if (!upstreamUrl) {
        return new Response(JSON.stringify({ error: 'Invalid auth path' }), {
            status: 400,
            headers: { 'content-type': 'application/json' },
        });
    }

    const headers = new Headers();
    for (const name of FORWARD_REQUEST_HEADERS) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
    }
    // Same-origin GETs often carry no Origin; Better Auth wants one for cookie-based calls.
    if (!headers.has('origin')) headers.set('origin', new URL(request.url).origin);

    const hasBody = !['GET', 'HEAD'].includes(request.method.toUpperCase());
    const upstream = await fetch(upstreamUrl, {
        method: request.method,
        headers,
        body: hasBody ? await request.arrayBuffer() : undefined,
        redirect: 'manual',
    });

    const out = new Headers();
    upstream.headers.forEach((value, name) => {
        if (!DROP_RESPONSE_HEADERS.has(name.toLowerCase())) out.set(name, value);
    });
    const cookies =
        typeof (upstream.headers as any).getSetCookie === 'function'
            ? (upstream.headers as any).getSetCookie()
            : [upstream.headers.get('set-cookie')].filter(Boolean);
    for (const cookie of cookies) out.append('set-cookie', cookie);
    out.set('cache-control', 'no-store');

    return new Response(upstream.status === 204 ? null : await upstream.arrayBuffer(), {
        status: upstream.status,
        headers: out,
    });
}

export const GET = proxyNeonAuth;
export const POST = proxyNeonAuth;
export const PUT = proxyNeonAuth;
export const PATCH = proxyNeonAuth;
export const DELETE = proxyNeonAuth;
export const OPTIONS = proxyNeonAuth;
