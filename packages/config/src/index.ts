import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';

/**
 * Loads the repo-root `.env`, walking up from cwd until the workspace root
 * (the package.json that declares `workspaces`).
 * Variables already set in the environment win, so CI / production are unaffected.
 */
export function loadRootEnv(): void {
  let dir = process.cwd();
  for (;;) {
    const envFile = join(dir, '.env');
    if (existsSync(envFile)) {
      process.loadEnvFile(envFile);
      return;
    }
    if (isWorkspaceRoot(dir)) return;
    const parent = dirname(dir);
    if (parent === dir) return;
    dir = parent;
  }
}

function isWorkspaceRoot(dir: string): boolean {
  const pkg = join(dir, 'package.json');
  if (!existsSync(pkg)) return false;
  try {
    return Array.isArray((JSON.parse(readFileSync(pkg, 'utf8')) as { workspaces?: unknown }).workspaces);
  } catch {
    return false;
  }
}

/** Parse env with a zod schema and fail fast with a readable message. */
export function parseEnv<T extends z.ZodTypeAny>(schema: T): z.infer<T> {
  loadRootEnv();
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    console.error(`Invalid environment variables:\n${issues}`);
    process.exit(1);
  }
  return result.data;
}

export const baseEnv = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  SENTRY_DSN: z.string().optional().transform((v) => (v ? v : undefined)),
});

export { z };
