import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { updateWorkspaceSchema } from '@/lib/validation/workspace';
import { serializeWorkspaceContext, updateWorkspace } from '@/services/workspaceService';

export const GET = apiHandler<{ workspaceId: string }>(async (_req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:read');
  return ok(serializeWorkspaceContext(wsCtx));
});

export const PATCH = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:manage');
  const body = updateWorkspaceSchema.parse(await req.json());
  return ok(await updateWorkspace(wsCtx, body));
});
