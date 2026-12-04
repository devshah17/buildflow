import * as React from 'react';
import type { Permission } from '@/lib/config/permissions';

/**
 * Hook returning permission check helpers for UI gating (server still enforces all checks).
 */
export function usePermissions(permissions: readonly Permission[] = []) {
  const permissionSet = React.useMemo(() => new Set(permissions), [permissions]);

  const can = React.useCallback(
    (permission: Permission) => permissionSet.has(permission),
    [permissionSet],
  );

  const canAny = React.useCallback(
    (required: readonly Permission[]) => required.some((perm) => permissionSet.has(perm)),
    [permissionSet],
  );

  return { can, canAny };
}
