import { apiHandler, created, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { createIssueLinkSchema } from '@/lib/validation/issue';
import { createIssueLink, listIssueLinks } from '@/services/issueCollabService';

export const GET = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (_req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    return ok(await listIssueLinks(projectCtx, issueId));
  },
);

export const POST = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:edit');
    const body = createIssueLinkSchema.parse(await req.json());
    return created(await createIssueLink(projectCtx, issueId, body));
  },
);
