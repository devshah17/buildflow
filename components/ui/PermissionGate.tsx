'use client';

import * as React from 'react';
import type { Permission } from '@/lib/config/permissions';
import { usePermissions } from '@/lib/hooks/usePermissions';

export interface PermissionGateProps {
  permissions: readonly Permission[];
  require: Permission;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Declarative UI access restriction paired with server-side RBAC enforcement.
 */
export function PermissionGate({
  permissions,
  require,
  fallback = null,
  children,
}: PermissionGateProps) {
  const { can } = usePermissions(permissions);
  return can(require) ? <>{children}</> : <>{fallback}</>;
}
