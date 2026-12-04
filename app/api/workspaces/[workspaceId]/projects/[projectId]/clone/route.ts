import { apiHandler, created } from '@/lib/api/response';
import {
  requireAuthUser,
  requireProjectAccess,
  requireWorkspaceAccess,
} from '@/lib/auth/rbac';
import { cloneProjectSchema } from '@/lib/validation/project';
import { cloneProject } from '@/services/projectService';

export const POST = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const { workspaceId, projectId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:create');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:read');
    const body = cloneProjectSchema.parse(await req.json());
    return created(await cloneProject(wsCtx, projectCtx, body));
  },
);
