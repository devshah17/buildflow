import { apiHandler, created, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { inviteMemberSchema } from '@/lib/validation/workspace';
import {
  createWorkspaceInvitation,
  listWorkspaceInvitations,
} from '@/services/invitationService';

export const GET = apiHandler<{ workspaceId: string }>(async (_req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:members:manage');
  return ok(await listWorkspaceInvitations(wsCtx));
});

export const POST = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:members:manage');
  const body = inviteMemberSchema.parse(await req.json());
  return created(await createWorkspaceInvitation(wsCtx, body));
});
