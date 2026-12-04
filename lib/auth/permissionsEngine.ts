import { ForbiddenError } from '@/lib/api/errors';
import {
  DEFAULT_ROLE_DEFINITIONS,
  getPermissionsForDefaultRole,
  isDefaultRoleKey,
  type Permission,
} from '@/lib/config/permissions';

export interface RolePermissionSource {
  key: string;
  permissions: readonly Permission[];
  rank: number;
}

export interface PermissionOverrideInput {
  allow?: readonly Permission[];
  deny?: readonly Permission[];
}

export interface EffectiveRoleResult {
  permissions: Set<Permission>;
  rank: number;
  roleKey: string;
}

/**
 * Resolves effective permissions and privilege rank from org membership, workspace/custom role, and overrides.
 */
export function resolveEffectivePermissions(options: {
  orgRoleKey?: string | null;
  workspaceRoleKey?: string | null;
  customRole?: RolePermissionSource | null;
  overrides?: PermissionOverrideInput | null;
  projectPermissions?: readonly Permission[];
}): EffectiveRoleResult {
  const permissionSet = new Set<Permission>();
  let highestRank = 0;
  let resolvedRoleKey = options.workspaceRoleKey ?? options.orgRoleKey ?? 'viewer';

  if (options.orgRoleKey && isDefaultRoleKey(options.orgRoleKey)) {
    const def = DEFAULT_ROLE_DEFINITIONS[options.orgRoleKey];
    highestRank = Math.max(highestRank, def.rank);
    // Organization-level admins inherit full permissions across workspaces in their org.
    if (options.orgRoleKey === 'super_admin' || options.orgRoleKey === 'organization_admin') {
      for (const perm of def.permissions) {
        permissionSet.add(perm);
      }
    }
  }

  if (options.customRole) {
    resolvedRoleKey = options.customRole.key;
    highestRank = Math.max(highestRank, options.customRole.rank);
    for (const perm of options.customRole.permissions) {
      permissionSet.add(perm);
    }
  } else if (options.workspaceRoleKey && isDefaultRoleKey(options.workspaceRoleKey)) {
    const def = DEFAULT_ROLE_DEFINITIONS[options.workspaceRoleKey];
    highestRank = Math.max(highestRank, def.rank);
    for (const perm of getPermissionsForDefaultRole(options.workspaceRoleKey)) {
      permissionSet.add(perm);
    }
  }

  if (options.projectPermissions) {
    for (const perm of options.projectPermissions) {
      permissionSet.add(perm);
    }
  }

  if (options.overrides?.allow) {
    for (const perm of options.overrides.allow) {
      permissionSet.add(perm);
    }
  }
  if (options.overrides?.deny) {
    for (const perm of options.overrides.deny) {
      permissionSet.delete(perm);
    }
  }

  return {
    permissions: permissionSet,
    rank: highestRank,
    roleKey: resolvedRoleKey,
  };
}

export function hasPermission(
  permissions: ReadonlySet<Permission> | readonly Permission[],
  required: Permission,
): boolean {
  if (Array.isArray(permissions)) {
    return permissions.includes(required);
  }
  return (permissions as ReadonlySet<Permission>).has(required);
}

/**
 * Prevents privilege escalation: an actor may only assign roles at or below their own rank.
 */
export function assertCanAssignRole(actorRank: number, targetRank: number): void {
  if (targetRank > actorRank) {
    throw new ForbiddenError('Cannot assign a role with higher privileges than your own');
  }
}
