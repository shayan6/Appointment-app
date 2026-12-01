import { z } from 'zod';

/**
 * Languages customers get their messages in. The booking app sends the one the
 * customer is using; the API stores it on the booking.
 */
export const CUSTOMER_LANGUAGES = ['en', 'ur'] as const;

export type CustomerLanguage = (typeof CUSTOMER_LANGUAGES)[number];

export const customerLanguage = z.enum(CUSTOMER_LANGUAGES);
