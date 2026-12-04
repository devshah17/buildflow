import { assertRateLimit, getClientIp } from '@/lib/api/rateLimit';
import { apiHandler, created } from '@/lib/api/response';
import { registerSchema } from '@/lib/validation/auth';
import { registerUser } from '@/services/authService';

export const POST = apiHandler(async (req) => {
  assertRateLimit({
    key: `register:${getClientIp(req)}`,
    maxRequests: 10,
    windowMs: 15 * 60 * 1000,
  });

  const body = registerSchema.parse(await req.json());
  const result = await registerUser(body);
  return created(result);
});
