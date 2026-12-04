import {
  requireAuthUser,
  requireProjectAccess,
  requireWorkspaceAccess,
  type ProjectAccessContext,
} from '@/lib/auth/rbac';
import type { Permission } from '@/lib/config/permissions';

/**
 * Resolves authenticated user, workspace, and project access in a single call
 * for project-scoped API route handlers.
 */
export async function resolveProjectRouteContext(
  params: Promise<{ workspaceId: string; projectId: string }>,
  requiredPermission: Permission,
): Promise<ProjectAccessContext> {
  const { workspaceId, projectId } = await params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
  return requireProjectAccess(wsCtx, projectId, requiredPermission);
}
