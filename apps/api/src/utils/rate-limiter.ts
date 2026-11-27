/**
 * A fixed-window rate limiter kept in memory: at most `limit` hits per key per window.
 * Enough for one API process (this app's size). With several API servers each keeps
 * its own count, so the effective limit becomes `limit × servers`.
 */
export type RateLimiter = {
  /** Counts a hit. `allowed` is false once the key is over the limit for this window. */
  hit: (key: string) => { allowed: boolean; retryAfterSeconds: number };
};

export function createRateLimiter(options: {
  limit: number;
  windowMs: number;
  /** Replaceable clock, for tests. */
  now?: () => number;
}): RateLimiter {
  const now = options.now ?? Date.now;
  const windows = new Map<string, { count: number; resetAt: number }>();

  function removeExpired(time: number) {
    for (const [key, window] of windows) {
      if (window.resetAt <= time) windows.delete(key);
    }
  }

  function hit(key: string) {
    const time = now();
    // Keep memory bounded: clear old windows now and then.
    if (windows.size > 10_000) removeExpired(time);

    let window = windows.get(key);
    if (!window || window.resetAt <= time) {
      window = { count: 0, resetAt: time + options.windowMs };
      windows.set(key, window);
    }
    window.count += 1;

    return {
      allowed: window.count <= options.limit,
      retryAfterSeconds: Math.max(1, Math.ceil((window.resetAt - time) / 1000)),
    };
  }

  return { hit };
}
