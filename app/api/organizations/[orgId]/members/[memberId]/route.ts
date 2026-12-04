import { z } from 'zod';
import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser, requireOrganizationAccess } from '@/lib/auth/rbac';
import { DEFAULT_ROLE_KEYS } from '@/lib/config/constants';
import { updateOrganizationMemberRole } from '@/services/organizationService';

const updateOrgMemberSchema = z.object({
  roleKey: z.enum(DEFAULT_ROLE_KEYS),
});

export const PATCH = apiHandler<{ orgId: string; memberId: string }>(
  async (req, context) => {
    const { orgId, memberId } = await context.params;
    const userCtx = await requireAuthUser();
    const orgCtx = await requireOrganizationAccess(userCtx, orgId, 'org:members:manage');
    const body = updateOrgMemberSchema.parse(await req.json());
    return ok(await updateOrganizationMemberRole(orgCtx, memberId, body.roleKey));
  },
);
