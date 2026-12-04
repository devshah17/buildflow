import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { paginationQuerySchema, parseSearchParams } from '@/lib/validation/common';
import { listWorkspaceMembers } from '@/services/memberService';

export const GET = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:read');
  const query = parseSearchParams(req.nextUrl.searchParams, paginationQuerySchema);
  const result = await listWorkspaceMembers(wsCtx, query);
  return ok(result.items, result.meta);
});
