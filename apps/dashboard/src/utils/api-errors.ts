import { ErrorCodes } from '@appt/shared';
import { ApiRequestError } from '../services/api-client';

/** A message for a failed save: the API's own words for known problems, else a general one. */
export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.code === ErrorCodes.FEATURE_DISABLED) {
      return "This feature isn't switched on for your business. Contact us to switch it on.";
    }
    if (error.code === ErrorCodes.VALIDATION) return 'Please check the form and try again.';
    if (error.status < 500 && error.code !== 'UNKNOWN') return error.message;
  }
  return "Couldn't save. Check your connection and try again.";
}
