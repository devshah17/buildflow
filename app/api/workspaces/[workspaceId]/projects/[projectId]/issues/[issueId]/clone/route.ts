import { apiHandler, created } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { cloneIssueSchema } from '@/lib/validation/issue';
import { cloneIssue } from '@/services/issueService';

export const POST = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:create');
    const rawBody = await req.json().catch(() => ({}));
    const body = cloneIssueSchema.parse(rawBody);
    return created(await cloneIssue(projectCtx, issueId, body));
  },
);
