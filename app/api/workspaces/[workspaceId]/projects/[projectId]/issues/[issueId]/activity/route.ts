import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { paginationQuerySchema, parseSearchParams } from '@/lib/validation/common';
import { listIssueActivity } from '@/services/issueService';

export const GET = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    const query = parseSearchParams(req.nextUrl.searchParams, paginationQuerySchema);
    const result = await listIssueActivity(projectCtx, issueId, query.page, query.limit);
    return ok(result.items, result.meta);
  },
);
