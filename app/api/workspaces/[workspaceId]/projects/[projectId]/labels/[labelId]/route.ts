import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { deleteLabel } from '@/services/issueCollabService';

export const DELETE = apiHandler<{ workspaceId: string; projectId: string; labelId: string }>(
  async (_req, context) => {
    const { labelId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:edit');
    return ok(await deleteLabel(projectCtx, labelId));
  },
);
