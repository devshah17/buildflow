import { apiHandler, ok } from '@/lib/api/response';
import { requireAuthUser } from '@/lib/auth/rbac';
import { deleteAccountSchema, updateProfileSchema } from '@/lib/validation/auth';
import {
  deleteUserAccount,
  getUserProfile,
  updateUserProfile,
} from '@/services/userService';

export const GET = apiHandler(async () => {
  const userCtx = await requireAuthUser();
  const profile = await getUserProfile(userCtx.userId);
  return ok(profile);
});

export const PATCH = apiHandler(async (req) => {
  const userCtx = await requireAuthUser();
  const body = updateProfileSchema.parse(await req.json());
  const updated = await updateUserProfile(userCtx.userId, body);
  return ok(updated);
});

export const DELETE = apiHandler(async (req) => {
  const userCtx = await requireAuthUser();
  const body = deleteAccountSchema.parse(await req.json());
  const result = await deleteUserAccount(userCtx.userId, body.password);
  return ok(result);
});
