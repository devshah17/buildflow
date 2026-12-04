import { apiHandler, created, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { createTeamSchema } from '@/lib/validation/workspace';
import { createTeam, listWorkspaceTeams } from '@/services/memberService';

export const GET = apiHandler<{ workspaceId: string }>(async (_req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'teams:read');
  return ok(await listWorkspaceTeams(wsCtx));
});

export const POST = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'teams:manage');
  const body = createTeamSchema.parse(await req.json());
  return created(await createTeam(wsCtx, body));
});
