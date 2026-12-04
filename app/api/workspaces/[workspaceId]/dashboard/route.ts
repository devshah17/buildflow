import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { parseSearchParams } from '@/lib/validation/common';
import { dashboardQuerySchema } from '@/lib/validation/project';
import { getWorkspaceDashboard } from '@/services/dashboardService';

export const GET = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:read');
  const query = parseSearchParams(req.nextUrl.searchParams, dashboardQuerySchema);
  return ok(await getWorkspaceDashboard(wsCtx, query));
});
