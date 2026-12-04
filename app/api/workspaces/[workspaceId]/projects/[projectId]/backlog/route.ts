import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { getProjectBacklog } from '@/services/sprintService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (_req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    return ok(await getProjectBacklog(projectCtx));
  },
);
