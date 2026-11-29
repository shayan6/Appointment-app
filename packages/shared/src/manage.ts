import { z } from 'zod';
import { appointmentStatus } from './appointments';
import { featureKey } from './features';
import { publicBusiness, publicService } from './booking-page';
import { reminderChannel } from './reminders';

/** Contracts for a customer's own booking, opened from their manage link (phase B4). */

/**
 * Customers can cancel or move a booking until this long before it starts.
 * After that, they call the business. Becomes a business setting if clients need it.
 */
export const CUSTOMER_CHANGE_CUTOFF_MINUTES = 120;

/** The secret from the manage link, sent with every manage request. */
export const manageTokenQuery = z.object({
  token: z.string().min(1).max(200),
});

/** GET /public/bookings/:ref/slots?token= */
export const manageSlotsQuery = manageTokenQuery.extend({
  /** First day to show; defaults to today in the business's time zone. */
  from: z.string().date().optional(),
  days: z.coerce.number().int().min(1).max(14).default(7),
});

/** GET /public/bookings/:ref, and the answer to a cancel or move */
export const myBookingResponse = z.object({
  business: publicBusiness,
  /** Customer-facing features, e.g. custom branding for the logo */
  features: z.array(featureKey),
  booking: z.object({
    refCode: z.string(),
    status: appointmentStatus,
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    /** The service with the price the customer booked at */
    service: publicService,
    customerName: z.string(),
    /** As stored: +923001234567 */
    phone: z.string(),
    reminderChannels: z.array(reminderChannel),
    notes: z.string().nullable(),
  }),
  /** Until when the customer can cancel or move it themselves; null once it can't change anymore. */
  changeableUntil: z.string().datetime().nullable(),
  /** True while the customer can still cancel or move it. */
  canChange: z.boolean(),
});

/** POST /public/bookings/:ref/reschedule?token= */
export const myBookingRescheduleRequest = z.object({
  startsAt: z.string().datetime(),
});

export type ManageSlotsQuery = z.input<typeof manageSlotsQuery>;
export type MyBookingResponse = z.infer<typeof myBookingResponse>;
export type MyBookingRescheduleRequest = z.infer<typeof myBookingRescheduleRequest>;
