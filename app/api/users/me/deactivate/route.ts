import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser } from '@/lib/auth/rbac';
import { deactivateAccountSchema } from '@/lib/validation/auth';
import { deactivateUserAccount } from '@/services/userService';

export const POST = apiHandler(async (req) => {
  const userCtx = await requireAuthUser();
  const body = deactivateAccountSchema.parse(await req.json());
  const result = await deactivateUserAccount(userCtx.userId, body.password);
  return ok(result);
});
