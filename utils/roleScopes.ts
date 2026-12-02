import { Role } from '../types';
import { DEFAULT_ROLE_SCOPE, LOCKED_ROLE_SCOPES, ROLES_WITHOUT_SCOPE, type RoleScope } from '../data/permissions';

/**
 * Work scope of each role ("city" = only the cities set on the account, "all" = every city),
 * as saved on the roles page. Loaded once after sign-in; until then every role uses the default.
 */
let savedScopes = new Map<Role, RoleScope>();

export const setRoleScopes = (scopes: Map<Role, RoleScope>) => {
    savedScopes = new Map(scopes);
};

export const roleHasScope = (role: Role | string | undefined | null): boolean =>
    Boolean(role) && !ROLES_WITHOUT_SCOPE.includes(role as Role);

export const isRoleScopeLocked = (role: Role | string | undefined | null): boolean =>
    Boolean(role && LOCKED_ROLE_SCOPES[role as Role]);

/** Scope for a role, from a given map (the roles page's draft) or from the saved settings. */
export const resolveRoleScope = (role: Role | string | undefined | null, scopes?: Map<Role, RoleScope>): RoleScope => {
    if (!role) return DEFAULT_ROLE_SCOPE;
    const locked = LOCKED_ROLE_SCOPES[role as Role];
    if (locked) return locked;
    return (scopes || savedScopes).get(role as Role) || DEFAULT_ROLE_SCOPE;
};

export const isAllCitiesRole = (role: Role | string | undefined | null): boolean =>
    roleHasScope(role) && resolveRoleScope(role) === 'all';
