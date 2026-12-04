import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireOrganizationAccess } from '@/lib/auth/rbac';
import { updateOrganizationSchema } from '@/lib/validation/workspace';
import { getOrganizationDetails, updateOrganization } from '@/services/organizationService';

export const GET = apiHandler<{ orgId: string }>(async (_req, context) => {
  const { orgId } = await context.params;
  const userCtx = await requireAuthUser();
  const orgCtx = await requireOrganizationAccess(userCtx, orgId, 'org:read');
  return ok(await getOrganizationDetails(orgCtx));
});

export const PATCH = apiHandler<{ orgId: string }>(async (req, context) => {
  const { orgId } = await context.params;
  const userCtx = await requireAuthUser();
  const orgCtx = await requireOrganizationAccess(userCtx, orgId, 'org:manage');
  const body = updateOrganizationSchema.parse(await req.json());
  return ok(await updateOrganization(orgCtx, body));
});
