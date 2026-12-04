import { apiHandler, ok } from '@/lib/api/response';
import {
  requireAuthUser,
  requireProjectAccess,
  requireWorkspaceAccess,
} from '@/lib/auth/rbac';
import { updateProjectSchema } from '@/lib/validation/project';
import { deleteProject, getProjectDetails, updateProject } from '@/services/projectService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (_req, context) => {
    const { workspaceId, projectId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:read');
    return ok(await getProjectDetails(projectCtx));
  },
);

export const PATCH = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const { workspaceId, projectId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:manage');
    const body = updateProjectSchema.parse(await req.json());
    return ok(await updateProject(projectCtx, body));
  },
);

export const DELETE = apiHandler<{ workspaceId: string; projectId: string }>(
  async (_req, context) => {
    const { workspaceId, projectId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:delete');
    return ok(await deleteProject(projectCtx));
  },
);
