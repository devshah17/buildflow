import { apiHandler, created, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { parseSearchParams } from '@/lib/validation/common';
import { createIssueSchema, listIssuesQuerySchema } from '@/lib/validation/issue';
import { createIssue, listProjectIssues } from '@/services/issueService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    const query = parseSearchParams(req.nextUrl.searchParams, listIssuesQuerySchema);
    const result = await listProjectIssues(projectCtx, query);
    return ok(result.items, result.meta);
  },
);

export const POST = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:create');
    const body = createIssueSchema.parse(await req.json());
    const issue = await createIssue(projectCtx, body);
    return created(issue);
  },
);
