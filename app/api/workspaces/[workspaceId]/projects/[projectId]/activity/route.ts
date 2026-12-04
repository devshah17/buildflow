import { apiHandler, ok } from '@/lib/api/response';
import {
  requireAuthUser,
  requireProjectAccess,
  requireWorkspaceAccess,
} from '@/lib/auth/rbac';
import { paginationQuerySchema, parseSearchParams } from '@/lib/validation/common';
import { listProjectActivity } from '@/services/projectService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const { workspaceId, projectId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:read');
    const query = parseSearchParams(req.nextUrl.searchParams, paginationQuerySchema);
    const result = await listProjectActivity(projectCtx, query);
    return ok(result.items, result.meta);
  },
);
