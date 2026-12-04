import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { updateMemberRoleSchema } from '@/lib/validation/workspace';
import { removeWorkspaceMember, updateWorkspaceMemberRole } from '@/services/memberService';

export const PATCH = apiHandler<{ workspaceId: string; memberId: string }>(
  async (req, context) => {
    const { workspaceId, memberId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:members:manage');
    const body = updateMemberRoleSchema.parse(await req.json());
    return ok(await updateWorkspaceMemberRole(wsCtx, memberId, body));
  },
);

export const DELETE = apiHandler<{ workspaceId: string; memberId: string }>(
  async (_req, context) => {
    const { workspaceId, memberId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:members:manage');
    return ok(await removeWorkspaceMember(wsCtx, memberId));
  },
);
