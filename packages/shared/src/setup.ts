import { z } from 'zod';
import { businessSlug, money } from './booking-page';
import { localDate } from './slots';

/** Contracts for the dashboard's setup pages (phase D2). The business always comes from the login. */

/** "09:30" — a clock time in the business's own time zone. */
export const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM, e.g. 09:30');

/** "24:00" is allowed as a closing time, for businesses open until midnight. */
const closingTime = z.union([timeOfDay, z.literal('24:00')]);

function minutes(time: string): number {
  const [hours, mins] = time.split(':').map(Number);
  return (hours ?? 0) * 60 + (mins ?? 0);
}

/** True for an IANA time zone name such as Asia/Karachi. */
export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Optional text; empty strings from a form mean "not set". */
function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));
}

// ── Business ────────────────────────────────────────────────────────────

export const businessProfile = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  timezone: z.string(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  logoUrl: z.string().nullable(),
});

/** PUT /business */
export const updateBusinessRequest = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().toLowerCase().pipe(businessSlug),
  timezone: z.string().refine(isTimeZone, 'Unknown time zone, e.g. Asia/Karachi'),
  address: optionalText(300),
  phone: optionalText(30),
  /** Custom branding only. Leave out to keep the current logo. */
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .url('Use a full link, e.g. https://example.pk/logo.png')
    .refine((url) => url.startsWith('https://'), 'The logo link must start with https://')
    .nullish()
    .or(z.literal('').transform(() => null)),
});

// ── Services ────────────────────────────────────────────────────────────

/** A service as the owner sees it, including inactive ones. */
export const ownerService = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  durationMinutes: z.number().int(),
  price: money,
  isActive: z.boolean(),
  sortOrder: z.number().int(),
});

/** POST /services and PUT /services/:id */
export const serviceInput = z.object({
  name: z.string().trim().min(1).max(100),
  description: optionalText(500),
  durationMinutes: z
    .number()
    .int()
    .min(5)
    .max(720)
    .refine((value) => value % 5 === 0, 'Use steps of 5 minutes'),
  /** Paisa: Rs 1,500 = 150000 */
  priceMinor: z.number().int().min(0).max(100_000_000),
  isActive: z.boolean().default(true),
});

/** DELETE /services/:id — a service with bookings is archived (hidden), not deleted. */
export const deleteServiceResponse = z.object({ outcome: z.enum(['deleted', 'archived']) });

// ── Opening hours ───────────────────────────────────────────────────────

export const openingInterval = z
  .object({ opensAt: timeOfDay, closesAt: closingTime })
  .refine((i) => minutes(i.closesAt) > minutes(i.opensAt), {
    message: 'Closing time must be after opening time',
  });

export const openingHoursDay = z.object({
  /** ISO weekday: 1 = Monday … 7 = Sunday */
  weekday: z.number().int().min(1).max(7),
  /** No intervals = closed. More than one = open with breaks in between. */
  intervals: z
    .array(openingInterval)
    .max(4)
    .refine((intervals) => {
      const sorted = [...intervals].sort((a, b) => minutes(a.opensAt) - minutes(b.opensAt));
      return sorted.every(
        (interval, i) => i === 0 || minutes(interval.opensAt) >= minutes(sorted[i - 1]!.closesAt),
      );
    }, 'Times on the same day overlap'),
});

/** PUT /opening-hours — the whole week, saved as one unit */
export const openingHoursRequest = z.object({
  days: z
    .array(openingHoursDay)
    .length(7)
    .refine((days) => new Set(days.map((d) => d.weekday)).size === 7, 'Give each weekday once'),
});

// ── Time off ────────────────────────────────────────────────────────────

/** POST /time-off — whole days, in the business's time zone, both included */
export const timeOffInput = z
  .object({ startDate: localDate, endDate: localDate, reason: optionalText(200) })
  .refine((t) => t.endDate >= t.startDate, {
    message: 'The last day must be on or after the first day',
    path: ['endDate'],
  });

export const timeOffEntry = z.object({
  id: z.string().uuid(),
  startDate: localDate,
  /** The last day off (included) */
  endDate: localDate,
  reason: z.string().nullable(),
});

// ── Bookings that no longer fit ─────────────────────────────────────────

/**
 * A confirmed booking that falls outside the new hours or inside a closure.
 * Nothing is cancelled automatically; the owner decides.
 */
export const bookingConflict = z.object({
  appointmentId: z.string().uuid(),
  refCode: z.string(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  customerName: z.string(),
  serviceName: z.string(),
});

export const openingHoursResponse = z.object({
  days: z.array(openingHoursDay),
  /** Upcoming bookings outside these hours (after a change) */
  conflicts: z.array(bookingConflict),
});

export const timeOffResponse = z.object({
  timeOff: timeOffEntry,
  conflicts: z.array(bookingConflict),
});

export type BusinessProfile = z.infer<typeof businessProfile>;
export type UpdateBusinessRequest = z.input<typeof updateBusinessRequest>;
export type OwnerService = z.infer<typeof ownerService>;
export type ServiceInput = z.input<typeof serviceInput>;
export type DeleteServiceResponse = z.infer<typeof deleteServiceResponse>;
export type OpeningInterval = z.infer<typeof openingInterval>;
export type OpeningHoursDay = z.infer<typeof openingHoursDay>;
export type OpeningHoursRequest = z.input<typeof openingHoursRequest>;
export type OpeningHoursResponse = z.infer<typeof openingHoursResponse>;
export type TimeOffInput = z.input<typeof timeOffInput>;
export type TimeOffEntry = z.infer<typeof timeOffEntry>;
export type TimeOffResponse = z.infer<typeof timeOffResponse>;
export type BookingConflict = z.infer<typeof bookingConflict>;
