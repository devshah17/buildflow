import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { deleteComponent } from '@/services/issueCollabService';

export const DELETE = apiHandler<{
  workspaceId: string;
  projectId: string;
  componentId: string;
}>(async (_req, context) => {
  const { componentId } = await context.params;
  const projectCtx = await resolveProjectRouteContext(context.params, 'projects:manage');
  return ok(await deleteComponent(projectCtx, componentId));
});
