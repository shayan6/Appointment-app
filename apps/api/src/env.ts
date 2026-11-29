import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Local dev: read the repo-root .env. In production, real env vars are used
// (variables that are already set are never overwritten).
const rootEnv = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  PORT: z.coerce.number().int().default(4000),
  // '::' listens on IPv6 and IPv4. Browsers try localhost as IPv6 (::1) first, so an IPv4-only
  // API can be hidden by another program on the same port. Use 0.0.0.0 where IPv6 is off.
  HOST: z.string().default('::'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://localhost:5173')
    .transform((v) =>
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  // Demo server only (deploy/): lets `npm run db:seed` reset the demo business in production.
  DEMO_SEED_ALLOWED: z.enum(['yes', 'no']).default('no'),
  // The demo owner's password. Set your own on a demo server, which anyone with the link can reach.
  DEMO_OWNER_PASSWORD: z.string().min(8).default('demo-password'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
