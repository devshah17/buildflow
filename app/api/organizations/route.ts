import { apiHandler, created, ok } from '@/lib/api/response';
import { requireAuthUser } from '@/lib/auth/rbac';
import { createOrganizationSchema } from '@/lib/validation/workspace';
import { createOrganization, listUserOrganizations } from '@/services/organizationService';

export const GET = apiHandler(async () => {
  const userCtx = await requireAuthUser();
  const organizations = await listUserOrganizations(userCtx.userId);
  return ok(organizations);
});

export const POST = apiHandler(async (req) => {
  const userCtx = await requireAuthUser();
  const body = createOrganizationSchema.parse(await req.json());
  const result = await createOrganization(userCtx.userId, body);
  return created(result);
});
