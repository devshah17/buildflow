import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { revokeWorkspaceInvitation } from '@/services/invitationService';

export const DELETE = apiHandler<{ workspaceId: string; invitationId: string }>(
  async (_req, context) => {
    const { workspaceId, invitationId } = await context.params;
    const userCtx = await requireAuthUser();
    const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:members:manage');
    return ok(await revokeWorkspaceInvitation(wsCtx, invitationId));
  },
);
