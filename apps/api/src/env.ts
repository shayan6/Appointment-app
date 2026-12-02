import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { envSchema } from './env-schema.js';

// Local dev: read the repo-root .env. In production, real env vars are used
// (variables that are already set are never overwritten).
const rootEnv = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
