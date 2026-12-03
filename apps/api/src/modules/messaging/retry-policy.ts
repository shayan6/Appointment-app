/** A message or reminder is tried this many times in all before it counts as failed. */
const MAX_SEND_ATTEMPTS = 3;

/** Wait before the 2nd and 3rd tries, so a provider's short outage passes. */
const RETRY_DELAYS_MINUTES = [1, 5];

/**
 * How long to wait before trying again after `attempts` failed tries, or null
 * when that was the last try.
 */
export function retryDelayMinutes(attempts: number): number | null {
  if (attempts >= MAX_SEND_ATTEMPTS) return null;
  return RETRY_DELAYS_MINUTES[attempts - 1] ?? null;
}
