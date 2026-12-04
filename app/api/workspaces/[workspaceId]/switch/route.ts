import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser } from '@/lib/auth/rbac';
import { switchActiveWorkspace } from '@/services/workspaceService';

export const POST = apiHandler<{ workspaceId: string }>(async (_req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const switched = await switchActiveWorkspace(userCtx, workspaceId);
  return ok(switched);
});
