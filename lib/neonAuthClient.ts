import { createInternalNeonAuth } from '@neon/auth';
import { SupabaseAuthAdapter } from '@neon/auth/vanilla/adapters';

/**
 * The full Neon Auth client (Better Auth + its validation library, ~160 KB before compression).
 * Loaded on demand by lib/supabase.ts: when someone signs in, signs up, or already has a
 * session. Anonymous visitors browse with a lightweight token and never download this.
 */
export const createNeonAuth = (authUrl: string) =>
    createInternalNeonAuth(authUrl, {
        adapter: SupabaseAuthAdapter({}),
        allowAnonymous: true,
    });

export type NeonAuth = ReturnType<typeof createNeonAuth>;
