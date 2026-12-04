import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { updateRoleSchema } from '@/lib/validation/workspace';
import { deleteCustomRole, updateCustomRole } from '@/services/memberService';

export const PATCH = apiHandler<{ workspaceId: string; roleId: string }>(
  async (req, context) => {
    const { workspaceId, roleId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'roles:manage');
    const body = updateRoleSchema.parse(await req.json());
    return ok(await updateCustomRole(wsCtx, roleId, body));
  },
);

export const DELETE = apiHandler<{ workspaceId: string; roleId: string }>(
  async (_req, context) => {
    const { workspaceId, roleId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'roles:manage');
    return ok(await deleteCustomRole(wsCtx, roleId));
  },
);
