import { z } from 'zod';

/** Every API error has this shape, so clients can switch on `code`. */
export const apiError = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export type ApiError = z.infer<typeof apiError>;

export const ErrorCodes = {
  BAD_REQUEST: 'BAD_REQUEST',
  VALIDATION: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  /** The chosen time isn't a bookable slot (closed, past, wrong step). */
  SLOT_UNAVAILABLE: 'SLOT_UNAVAILABLE',
  /** The chosen time was just taken by someone else. */
  SLOT_TAKEN: 'SLOT_TAKEN',
  /** The 10-minute hold ran out before the customer confirmed. */
  HOLD_EXPIRED: 'HOLD_EXPIRED',
  /** Too close to the appointment for the customer to change it; they call the business instead. */
  CHANGE_TOO_LATE: 'CHANGE_TOO_LATE',
  /** e.g. completing a cancelled appointment. */
  INVALID_STATUS_CHANGE: 'INVALID_STATUS_CHANGE',
  /** The business doesn't have this feature (feature flags). */
  FEATURE_DISABLED: 'FEATURE_DISABLED',
  /** Too many requests from one address or for one phone number; try again later. */
  RATE_LIMITED: 'RATE_LIMITED',
  /** Wrong email or password at login. Deliberately doesn't say which. */
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  /** No session, or it expired: log in again. */
  UNAUTHORIZED: 'UNAUTHORIZED',
  /** Logged in, but this account can't do that (e.g. a platform admin on a business page). */
  FORBIDDEN: 'FORBIDDEN',
  /** Something with that name already exists, e.g. a business slug or an email. */
  CONFLICT: 'CONFLICT',
  INTERNAL: 'INTERNAL_ERROR',
} as const;
