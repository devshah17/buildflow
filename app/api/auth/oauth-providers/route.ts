import { connection } from 'next/server';
import { ok } from '@/lib/api/response';

export async function GET() {
  await connection();
  return ok({
    google: Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
    ),
  });
}
