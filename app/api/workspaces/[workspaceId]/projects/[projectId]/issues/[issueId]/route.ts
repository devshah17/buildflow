import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { updateIssueSchema } from '@/lib/validation/issue';
import { deleteIssue, getIssueDetails, updateIssue } from '@/services/issueService';

export const GET = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (_req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    return ok(await getIssueDetails(projectCtx, issueId));
  },
);

export const PATCH = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:edit');
    const body = updateIssueSchema.parse(await req.json());
    return ok(await updateIssue(projectCtx, issueId, body));
  },
);

export const DELETE = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (_req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:delete');
    return ok(await deleteIssue(projectCtx, issueId));
  },
);
