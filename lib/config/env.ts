import { z } from 'zod';

function stripOuterQuotes(value: string): string {
  return value.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
}

const optionalTrimmed = z
  .string()
  .optional()
  .transform((value) => (value === undefined ? undefined : stripOuterQuotes(value) || undefined));

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z
    .string()
    .transform(stripOuterQuotes)
    .pipe(
      z
        .string()
        .min(1, 'MONGODB_URI is required')
        .refine(
          (value) => value.startsWith('mongodb://') || value.startsWith('mongodb+srv://'),
          'MONGODB_URI must start with mongodb:// or mongodb+srv://',
        ),
    ),
  NEXT_PUBLIC_APP_NAME: z.string().transform(stripOuterQuotes).pipe(z.string().min(1)).default('BuildFlow'),
  NEXT_PUBLIC_APP_URL: z.string().transform(stripOuterQuotes).pipe(z.string().url()).default('http://localhost:3000'),
  AUTH_SECRET: optionalTrimmed,
  AUTH_URL: optionalTrimmed,
  GOOGLE_CLIENT_ID: optionalTrimmed,
  GOOGLE_CLIENT_SECRET: optionalTrimmed,
  REDIS_URL: optionalTrimmed,
  SMTP_HOST: optionalTrimmed,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: optionalTrimmed,
  SMTP_PASS: optionalTrimmed,
  SMTP_FROM: z.string().transform(stripOuterQuotes).default('BuildFlow <no-reply@buildflow.local>'),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Parses and validates server environment variables from a raw key/value record.
 */
export function parseServerEnv(rawEnv: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return result.data;
}

let cachedEnv: ServerEnv | null = null;

/**
 * Returns cached validated server environment variables.
 */
export function getServerEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv(process.env);
  }
  return cachedEnv;
}

/**
 * Clears cached server environment (intended for isolated unit tests).
 */
export function resetServerEnvCache(): void {
  cachedEnv = null;
}
