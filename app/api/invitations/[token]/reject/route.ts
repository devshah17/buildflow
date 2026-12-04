import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser } from '@/lib/auth/rbac';
import { rejectInvitation } from '@/services/invitationService';

export const POST = apiHandler<{ token: string }>(async (_req, context) => {
  const { token } = await context.params;
  const userCtx = await requireAuthUser();
  return ok(await rejectInvitation(token, userCtx));
});
