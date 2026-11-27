import { z } from 'zod';

/** A calendar date in the business's local time: "2026-12-01". */
export const localDate = z.string().date();

/** GET /public/b/:slug/slots query */
export const slotsQuery = z.object({
  serviceId: z.string().uuid(),
  /** First day to show; defaults to today in the business's time zone. */
  from: localDate.optional(),
  days: z.coerce.number().int().min(1).max(14).default(7),
});

export const publicSlot = z.object({
  /** ISO 8601 instants (UTC). Show them in the business's time zone. */
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  /** False when already booked or held: show it crossed out. */
  isAvailable: z.boolean(),
});

export const slotDay = z.object({
  date: localDate,
  /** No opening hours that day. An open day can still have no slots, e.g. when they've all passed. */
  isClosed: z.boolean(),
  slots: z.array(publicSlot),
});

/** GET /public/b/:slug/slots */
export const slotsResponse = z.object({
  timezone: z.string(),
  days: z.array(slotDay),
});

export type SlotsQuery = z.input<typeof slotsQuery>;
export type PublicSlot = z.infer<typeof publicSlot>;
export type SlotDay = z.infer<typeof slotDay>;
export type SlotsResponse = z.infer<typeof slotsResponse>;
