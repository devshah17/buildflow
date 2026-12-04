import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser } from '@/lib/auth/rbac';
import { changePasswordSchema } from '@/lib/validation/auth';
import { changeUserPassword } from '@/services/userService';

export const POST = apiHandler(async (req) => {
  const userCtx = await requireAuthUser();
  const body = changePasswordSchema.parse(await req.json());
  const result = await changeUserPassword(
    userCtx.userId,
    body.currentPassword,
    body.newPassword,
  );
  return ok(result);
});
