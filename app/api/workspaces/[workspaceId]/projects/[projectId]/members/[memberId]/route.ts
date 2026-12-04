import { apiHandler, ok } from '@/lib/api/response';
import {
  requireAuthUser,
  requireProjectAccess,
  requireWorkspaceAccess,
} from '@/lib/auth/rbac';
import { updateProjectMemberSchema } from '@/lib/validation/project';
import { removeProjectMember, updateProjectMember } from '@/services/projectService';

export const PATCH = apiHandler<{ workspaceId: string; projectId: string; memberId: string }>(
  async (req, context) => {
    const { workspaceId, projectId, memberId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:members:manage');
    const body = updateProjectMemberSchema.parse(await req.json());
    return ok(await updateProjectMember(projectCtx, memberId, body));
  },
);

export const DELETE = apiHandler<{ workspaceId: string; projectId: string; memberId: string }>(
  async (_req, context) => {
    const { workspaceId, projectId, memberId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:members:manage');
    return ok(await removeProjectMember(projectCtx, memberId));
  },
);
