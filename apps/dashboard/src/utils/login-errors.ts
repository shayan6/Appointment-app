import { ErrorCodes } from '@appt/shared';
import { ApiRequestError } from '../services/api-client';

/** What to tell the owner when logging in fails. */
export function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.code === ErrorCodes.INVALID_CREDENTIALS) return 'Wrong email or password.';
    if (error.code === ErrorCodes.RATE_LIMITED) {
      return 'Too many attempts. Please wait a minute and try again.';
    }
  }
  return "Couldn't log in. Check your connection and try again.";
}
