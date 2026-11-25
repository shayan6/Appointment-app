import { baseEnv, parseEnv, z } from '@appt/config';

export const env = parseEnv(
  baseEnv.extend({
    WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
  }),
);
