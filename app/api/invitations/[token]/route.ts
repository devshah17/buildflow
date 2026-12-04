import { apiHandler, ok } from '@/lib/api/response';
import { getInvitationByToken } from '@/services/invitationService';

export const GET = apiHandler<{ token: string }>(async (_req, context) => {
  const { token } = await context.params;
  return ok(await getInvitationByToken(token));
});
