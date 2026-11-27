import { z } from 'zod';
import { featureKey } from './features';

/** Booking-link slugs: lowercase letters, digits and single hyphens ("city-clinic"). */
export const businessSlug = z
  .string()
  .min(1)
  .max(63)
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    'Use lowercase letters, digits and single hyphens, e.g. city-clinic',
  );

export const money = z.object({
  /** Minor units (paisa): 150000 = Rs 1,500. */
  amountMinor: z.number().int().nonnegative(),
  currency: z.string().length(3),
});

export const publicBusiness = z.object({
  slug: z.string(),
  name: z.string(),
  logoUrl: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  timezone: z.string(),
});

export const publicService = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  durationMinutes: z.number().int().positive(),
  price: money,
});

/** GET /public/b/:slug */
export const bookingPageResponse = z.object({
  business: publicBusiness,
  services: z.array(publicService),
  /** Customer-facing features enabled for this business, e.g. which reminder channels to offer. */
  features: z.array(featureKey),
});

export type Money = z.infer<typeof money>;
export type PublicBusiness = z.infer<typeof publicBusiness>;
export type PublicService = z.infer<typeof publicService>;
export type BookingPageResponse = z.infer<typeof bookingPageResponse>;
