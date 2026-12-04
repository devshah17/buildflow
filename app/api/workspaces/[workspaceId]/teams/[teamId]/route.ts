import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { updateTeamSchema } from '@/lib/validation/workspace';
import { deleteTeam, updateTeam } from '@/services/memberService';

export const PATCH = apiHandler<{ workspaceId: string; teamId: string }>(
  async (req, context) => {
    const { workspaceId, teamId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'teams:manage');
    const body = updateTeamSchema.parse(await req.json());
    return ok(await updateTeam(wsCtx, teamId, body));
  },
);

export const DELETE = apiHandler<{ workspaceId: string; teamId: string }>(
  async (_req, context) => {
    const { workspaceId, teamId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'teams:manage');
    return ok(await deleteTeam(wsCtx, teamId));
  },
);
