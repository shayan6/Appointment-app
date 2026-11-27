import { z } from 'zod';
import { featureKey } from './features';

/** Lower-case and trimmed, the way emails are stored. */
export const email = z.string().trim().toLowerCase().email().max(254);

/** POST /auth/login */
export const loginRequest = z.object({
  email,
  password: z.string().min(1).max(200),
});

export const userRole = z.enum(['owner', 'platform_admin']);

export const sessionUser = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string(),
  role: userRole,
});

export const sessionBusiness = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  timezone: z.string(),
});

/** GET /auth/me, and the body of a successful POST /auth/login */
export const meResponse = z.object({
  user: sessionUser,
  /** The owner's business; null for a platform admin */
  business: sessionBusiness.nullable(),
  /** Features enabled for the business, so the dashboard can show or hide them */
  features: z.array(featureKey),
});

export type LoginRequest = z.input<typeof loginRequest>;
export type UserRole = z.infer<typeof userRole>;
export type SessionUser = z.infer<typeof sessionUser>;
export type SessionBusiness = z.infer<typeof sessionBusiness>;
export type MeResponse = z.infer<typeof meResponse>;
