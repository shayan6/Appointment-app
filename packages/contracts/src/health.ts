import { z } from 'zod';

export const dependencyStatus = z.enum(['ok', 'down']);

export const healthResponse = z.object({
  status: z.enum(['ok', 'degraded']),
  version: z.string(),
  uptimeSeconds: z.number(),
  checks: z.object({
    database: dependencyStatus,
    redis: dependencyStatus,
  }),
});

export type HealthResponse = z.infer<typeof healthResponse>;
