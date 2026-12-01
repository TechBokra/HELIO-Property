import { supabase, resolveNeonUrls } from '../lib/supabase';
import { Permission, Role } from '../types';
import { requireAnyPermission } from './authGuard';

export type CredentialAction = 
    | 'PASSWORD_RESET_INITIATED'
    | 'PASSWORD_RESET_COMPLETED'
    | 'PASSWORD_RESET_EMAIL_SENT';

export interface CredentialAuditEntry {
    id: string;
    action: CredentialAction;
    actorId: string;
    targetUserId: string;
    timestamp: string;
    success: boolean;
    details?: string;
}

/**
 * Section 3: Retrieves credential audit logs from the dedicated public.credential_audit_log table.
 * Strictly append-only, immutable audit trail.
 */
export const getCredentialAuditLogs = async (targetUserId?: string): Promise<CredentialAuditEntry[]> => {
    try {
        let query = supabase
            .from('credential_audit_log')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100);

        if (targetUserId) {
            query = query.eq('target_user_id', targetUserId);
        }

        const { data, error } = await query;
        if (error) {
            console.error('Authoritative error reading credential_audit_log:', error.message);
            return [];
        }

        return (data || []).map(row => ({
            id: row.id,
            action: row.action as CredentialAction,
            actorId: row.actor_user_id || 'System',
            targetUserId: row.target_user_id || '',
            timestamp: row.created_at,
            success: Boolean(row.success),
            details: row.details || undefined
        }));
    } catch (err) {
        console.error('Exception fetching credential audit log:', err);
        return [];
    }
};

/**
 * Section 1 & 2: Send password reset email via privileged server endpoint.
 * - Obtains active Supabase access token for Authorization Bearer header.
 * - Does NOT send actorId or actorRole in request body (server derives identity).
 * - Never falls back to browser-side bypass if server fails.
 */
export const sendPasswordResetEmail = async (
    targetEmail: string,
    targetUserId?: string
): Promise<{ success: boolean; message: string }> => {
    requireAnyPermission([Permission.MANAGE_USER_CREDENTIALS, Permission.MANAGE_USERS]);

    if (!targetEmail || !targetEmail.includes('@')) {
        throw new Error('البريد الإلكتروني المدخل غير صالح.');
    }

    // Retrieve active access token from Supabase session
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    if (!token) {
        throw new Error('جلسة الدخول غير صالحة أو منتهية. يرجى إعادة تسجيل الدخول كمسؤول.');
    }

    const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            action: 'send_password_reset',
            targetUserEmail: targetEmail.trim().toLowerCase(),
            targetUserId: targetUserId || undefined
        })
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
        throw new Error(data.error || 'فشل إرسال رابط إعادة تعيين كلمة المرور من الخادم.');
    }

    return {
        success: true,
        message: 'تم إرسال رابط إعادة تعيين كلمة المرور بنجاح.'
    };
};

/**
 * Section 1, 2, 5: Administrator direct password reset.
 * - Strictly server-side execution with Bearer token authentication.
 * - Validates role escalation server-side.
 * - Passwords are never stored in localStorage, application tables, or client logs.
 */
export const adminResetPassword = async (
    targetUserId: string,
    newPassword: string
): Promise<{ success: boolean; message: string }> => {
    requireAnyPermission([Permission.MANAGE_USER_CREDENTIALS]);

    if (!targetUserId) {
        throw new Error('معرف المستخدم المستهدف مطلوب.');
    }

    if (!newPassword || newPassword.length < 6) {
        throw new Error('يجب أن تتكون كلمة المرور من 6 أحرف أو أرقام على الأقل.');
    }

    if (newPassword.length > 128) {
        throw new Error('تجاوزت كلمة المرور الحد الأقصى المسموح به (128 حرف).');
    }

    // Retrieve active access token from Supabase session
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    if (!token) {
        throw new Error('جلسة الدخول غير صالحة أو منتهية. يرجى إعادة تسجيل الدخول كمسؤول.');
    }

    const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            action: 'reset_password',
            targetUserId,
            newPassword
        })
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
        throw new Error(data.error || 'فشل تعيين كلمة المرور عبر الخادم.');
    }

    return {
        success: true,
        message: 'تم تعيين كلمة المرور الجديدة للمستخدم بنجاح.'
    };
};

/**
 * Creates a sign-in account on the server and returns its user id.
 * Used when staff create partners, internal users or team members: doing the sign-up
 * in the browser would replace the creator's own session.
 */
export const createAccountOnServer = async (
    email: string,
    password: string,
    name?: string
): Promise<string> => {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) {
        throw new Error('جلسة الدخول غير صالحة أو منتهية. يرجى إعادة تسجيل الدخول.');
    }

    const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'create_account', email: email.trim().toLowerCase(), password, name })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.userId) {
        throw new Error(data.error || 'تعذر إنشاء الحساب.');
    }
    return data.userId as string;
};

/**
 * Changes the signed-in user's own password (Neon Auth / Better Auth `change-password`).
 * The current password is required by the auth service. Other sessions stay signed in.
 */
export const changeOwnPassword = async (currentPassword: string, newPassword: string): Promise<void> => {
    if (!currentPassword) {
        throw new Error('أدخل كلمة المرور الحالية لتغييرها.');
    }
    if (!newPassword || newPassword.length < 8) {
        throw new Error('يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.');
    }
    const { authUrl } = resolveNeonUrls();
    const res = await fetch(`${authUrl}/change-password`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: false }),
    });
    if (!res.ok) {
        const body: any = await res.json().catch(() => ({}));
        const code = String(body?.code || '');
        if (code === 'PASSWORD_TOO_SHORT') throw new Error('كلمة المرور الجديدة قصيرة جداً (8 أحرف على الأقل).');
        if (code === 'PASSWORD_TOO_LONG') throw new Error('كلمة المرور الجديدة طويلة جداً.');
        if (code === 'INVALID_PASSWORD' || code === 'INVALID_EMAIL_OR_PASSWORD') {
            throw new Error('كلمة المرور الحالية غير صحيحة.');
        }
        if (res.status === 401) throw new Error('انتهت الجلسة. سجّل الدخول من جديد ثم حاول مرة أخرى.');
        throw new Error(body?.message || `تعذر تغيير كلمة المرور (HTTP ${res.status}).`);
    }
};
