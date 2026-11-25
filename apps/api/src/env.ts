import { baseEnv, parseEnv, z } from '@appt/config';

export const env = parseEnv(
  baseEnv.extend({
    API_PORT: z.coerce.number().int().default(4000),
    API_HOST: z.string().default('0.0.0.0'),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000,http://localhost:5173')
      .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  }),
);

export type Env = typeof env;
