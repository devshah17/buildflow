import { apiHandler, created, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { createCommentSchema } from '@/lib/validation/issue';
import { createComment, listIssueComments } from '@/services/issueCollabService';

export const GET = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (_req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    return ok(await listIssueComments(projectCtx, issueId));
  },
);

export const POST = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'comments:create');
    const body = createCommentSchema.parse(await req.json());
    return created(await createComment(projectCtx, issueId, body));
  },
);
