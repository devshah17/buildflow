import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { toggleWatchIssue } from '@/services/issueService';

export const POST = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (_req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    return ok(await toggleWatchIssue(projectCtx, issueId));
  },
);
