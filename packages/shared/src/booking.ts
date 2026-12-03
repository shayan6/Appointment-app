import { z } from 'zod';
import { normalizePhone } from './phone';
import { customerLanguage } from './languages';
import { reminderChannel } from './reminders';

/** POST /public/b/:slug/holds */
export const holdRequest = z.object({
  serviceId: z.string().uuid(),
  startsAt: z.string().datetime(),
});

export const holdResponse = z.object({
  holdId: z.string().uuid(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  /** Seconds left when the response was sent; use this for a countdown, not the device clock. */
  expiresInSeconds: z.number().int().nonnegative(),
});

export const customerName = z.string().trim().min(1).max(100);

/** Any format a customer types ("0300 1234567", "+92 300 …"); stored as +923001234567. */
export const customerPhone = z
  .string()
  .trim()
  .max(30)
  .refine((value) => normalizePhone(value) !== null, { message: 'Phone number is not valid' });

/** POST /public/b/:slug/holds/:holdId/confirm */
export const confirmRequest = z.object({
  name: customerName,
  phone: customerPhone,
  reminderChannels: z
    .array(reminderChannel)
    .max(3)
    .default([])
    .transform((channels) => [...new Set(channels)]),
  notes: z.string().trim().max(500).nullish(),
  /** The language the customer booked in; their messages use it. */
  language: customerLanguage.default('en'),
});

export const confirmResponse = z.object({
  /** e.g. "K7P-4QX": what the customer quotes at the business */
  refCode: z.string(),
  /** Secret for the customer's manage-booking link (phase B4). Sent once; only its hash is stored. */
  manageToken: z.string(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  /** The phone number as stored: +923001234567 */
  phone: z.string(),
  reminderChannels: z.array(reminderChannel),
  /** When the reminder goes out; null when there's none (no channel chosen, or booked too late). */
  reminderSendAt: z.string().datetime().nullable(),
});

export type HoldRequest = z.infer<typeof holdRequest>;
export type HoldResponse = z.infer<typeof holdResponse>;
export type ConfirmRequest = z.input<typeof confirmRequest>;
export type ConfirmResponse = z.infer<typeof confirmResponse>;
