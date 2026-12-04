import { apiHandler, created, ok } from '@/lib/api/response';
import {
  requireAuthUser,
  requireProjectAccess,
  requireWorkspaceAccess,
} from '@/lib/auth/rbac';
import { addProjectMemberSchema } from '@/lib/validation/project';
import { addProjectMember, listProjectMembers } from '@/services/projectService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (_req, context) => {
    const { workspaceId, projectId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:read');
    return ok(await listProjectMembers(projectCtx));
  },
);

export const POST = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const { workspaceId, projectId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
    const projectCtx = await requireProjectAccess(wsCtx, projectId, 'projects:members:manage');
    const body = addProjectMemberSchema.parse(await req.json());
    return created(await addProjectMember(projectCtx, body));
  },
);
