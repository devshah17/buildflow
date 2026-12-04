import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireOrganizationAccess } from '@/lib/auth/rbac';
import { listOrganizationMembers } from '@/services/organizationService';

export const GET = apiHandler<{ orgId: string }>(async (_req, context) => {
  const { orgId } = await context.params;
  const userCtx = await requireAuthUser();
  const orgCtx = await requireOrganizationAccess(userCtx, orgId, 'org:read');
  return ok(await listOrganizationMembers(orgCtx));
});
