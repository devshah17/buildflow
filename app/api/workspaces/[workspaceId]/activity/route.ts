import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { paginationQuerySchema, parseSearchParams } from '@/lib/validation/common';
import { listWorkspaceActivity } from '@/services/workspaceService';

export const GET = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:activity:view');
  const query = parseSearchParams(req.nextUrl.searchParams, paginationQuerySchema);
  const result = await listWorkspaceActivity(wsCtx, query);
  return ok(result.items, result.meta);
});
