import { apiHandler, ok } from '@/lib/api/response';
import {
  requireAuthUser,
  requireProjectAccess,
  requireWorkspaceAccess,
} from '@/lib/auth/rbac';
import { archiveProject } from '@/services/projectService';

export const POST = apiHandler<{ workspaceId: string; projectId: string }>(
  async (_req, context) => {
    const { workspaceId, projectId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:manage');
    return ok(await archiveProject(projectCtx));
  },
);
