import { apiHandler, created, ok } from '@/lib/api/response';
import { requireAuthUser } from '@/lib/auth/rbac';
import { createWorkspaceSchema } from '@/lib/validation/workspace';
import { createWorkspace, listUserWorkspaces } from '@/services/workspaceService';

export const GET = apiHandler(async () => {
  const userCtx = await requireAuthUser();
  const workspaces = await listUserWorkspaces(userCtx.userId);
  return ok(workspaces);
});

export const POST = apiHandler(async (req) => {
  const userCtx = await requireAuthUser();
  const body = createWorkspaceSchema.parse(await req.json());
  const workspace = await createWorkspace(userCtx, body);
  return created(workspace);
});
