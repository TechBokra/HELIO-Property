import { supabase } from '../lib/supabase';
import { Role, Permission } from '../types';
import { rolePermissions as defaultRolePermissions, LOCKED_ROLE_SCOPES, type RoleScope } from '../data/permissions';
import { requireSuperAdmin } from './authGuard';
import { resolveRoleScope, roleHasScope, setRoleScopes } from '../utils/roleScopes';

type PermissionRecord = { role: Role; permissions: Permission[]; scope?: RoleScope };

export type RoleConfig = {
    permissions: Map<Role, Permission[]>;
    scopes: Map<Role, RoleScope>;
    /** True when settings were saved on the roles page (otherwise these are the code defaults). */
    saved: boolean;
};

export const normalizeRole = (r: any): Role => {
    const s = String(r || '').trim().toLowerCase();
    if (s === 'developer' || s === 'developer_partner') return Role.DEVELOPER_PARTNER;
    if (s === 'finishing' || s === 'finishing_partner') return Role.FINISHING_PARTNER;
    if (s === 'agency' || s === 'agency_partner') return Role.AGENCY_PARTNER;
    if (s === 'super_admin') return Role.SUPER_ADMIN;
    if (s === 'customer') return Role.CUSTOMER;
    return r as Role;
};

let configInFlight: Promise<RoleConfig> | null = null;

/**
 * Loads role permissions and work scopes saved on the roles page (site_content
 * `role_permissions`), on top of the code defaults. Roles added in code after the last save
 * keep their defaults. Also makes the scopes available to the city-scope helpers.
 */
export const getRoleConfig = async (options?: { fresh?: boolean }): Promise<RoleConfig> => {
    if (configInFlight && !options?.fresh) return configInFlight;
    configInFlight = (async () => {
        let records: PermissionRecord[] = [];
        try {
            const { data, error } = await supabase
                .from('site_content')
                .select('content')
                .eq('key', 'role_permissions')
                .maybeSingle();
            if (!error && Array.isArray(data?.content)) records = data.content;
        } catch (e) {
            console.warn('Notice: using the code role permissions', e);
        }

        const permissions = new Map<Role, Permission[]>(defaultRolePermissions);
        const scopes = new Map<Role, RoleScope>();
        records.forEach((record) => {
            const role = normalizeRole(record?.role);
            if (!role || role === Role.SUPER_ADMIN) return;
            if (Array.isArray(record.permissions)) {
                const known = new Set(Object.values(Permission));
                permissions.set(role, record.permissions.filter((p) => known.has(p)));
            }
            if (record.scope === 'city' || record.scope === 'all') scopes.set(role, record.scope);
        });
        setRoleScopes(scopes);
        return { permissions, scopes, saved: records.length > 0 };
    })();
    try {
        return await configInFlight;
    } catch (e) {
        configInFlight = null;
        throw e;
    }
};

export const getRolePermissions = async (): Promise<Map<Role, Permission[]>> => (await getRoleConfig()).permissions;

/** Cities stored on an account whose role works in every city. */
const ALL_CITIES = ['*'];

/**
 * When a role switches between "every city" and "chosen cities", its accounts follow: every
 * city stores the wildcard (which the database checks), and accounts leaving it fall back to
 * their home city until the admin picks their cities.
 */
const syncAccountsToScopeChanges = async (previous: Map<Role, RoleScope>, next: Map<Role, RoleScope>) => {
    const changed: { role: Role; scope: RoleScope }[] = [];
    next.forEach((scope, role) => {
        if (!roleHasScope(role) || LOCKED_ROLE_SCOPES[role]) return;
        if (resolveRoleScope(role, previous) !== scope) changed.push({ role, scope });
    });

    let movedToHomeCity = 0;
    for (const { role, scope } of changed) {
        if (scope === 'all') {
            const { error } = await supabase.from('partners').update({ allowed_cities: ALL_CITIES }).eq('role', role);
            if (error) throw new Error(`Failed to give ${role} accounts every city: ${error.message}`);
        } else {
            const { data, error } = await supabase
                .from('partners')
                .update({ allowed_cities: ['heliopolis'] })
                .eq('role', role)
                .contains('allowed_cities', ALL_CITIES)
                .select('id');
            if (error) throw new Error(`Failed to limit ${role} accounts to a city: ${error.message}`);
            movedToHomeCity += data?.length || 0;
        }
    }
    return { changedRoles: changed.map((c) => c.role), movedToHomeCity };
};

/**
 * Saves role permissions and work scopes. Super admin only (the database refuses this key
 * from anyone else too). Returns which roles changed scope and how many accounts were set
 * back to their home city.
 */
export const updateRolePermissions = async (
    updatedPermissions: Map<Role, Permission[]>,
    updatedScopes?: Map<Role, RoleScope>
): Promise<{ changedRoles: Role[]; movedToHomeCity: number }> => {
    requireSuperAdmin();

    const previous = (await getRoleConfig({ fresh: true })).scopes;
    const scopes = updatedScopes || previous;

    const records: PermissionRecord[] = Array.from(updatedPermissions.entries())
        .filter(([role]) => role !== Role.SUPER_ADMIN)
        .map(([role, permissions]) => {
            const record: PermissionRecord = { role, permissions };
            if (roleHasScope(role)) record.scope = resolveRoleScope(role, scopes);
            return record;
        });

    const { error } = await supabase
        .from('site_content')
        .upsert({ key: 'role_permissions', content: records, updated_at: new Date().toISOString() });
    if (error) {
        console.error('Failed to update role permissions:', error);
        throw new Error(`Failed to save role permissions: ${error.message}`);
    }

    const result = await syncAccountsToScopeChanges(previous, scopes);
    await getRoleConfig({ fresh: true });
    return result;
};
