import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { updateDashboardPreferencesSchema } from '@/lib/validation/project';
import { updateDashboardPreferences } from '@/services/dashboardService';

export const PATCH = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'workspace:read');
  const body = updateDashboardPreferencesSchema.parse(await req.json());
  return ok(await updateDashboardPreferences(wsCtx, body));
});
