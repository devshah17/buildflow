import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { moveIssueSchema } from '@/lib/validation/issue';
import { moveIssueToProject } from '@/services/issueService';

export const POST = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:edit');
    const body = moveIssueSchema.parse(await req.json());
    return ok(await moveIssueToProject(projectCtx, issueId, body));
  },
);
