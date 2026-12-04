import { apiHandler, created, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { createRoleSchema } from '@/lib/validation/workspace';
import { createCustomRole, listWorkspaceRoles } from '@/services/memberService';

export const GET = apiHandler<{ workspaceId: string }>(async (_req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'roles:read');
  return ok(await listWorkspaceRoles(wsCtx));
});

export const POST = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'roles:manage');
  const body = createRoleSchema.parse(await req.json());
  return created(await createCustomRole(wsCtx, body));
});
