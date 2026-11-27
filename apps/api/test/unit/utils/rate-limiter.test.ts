import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '../../../src/utils/rate-limiter.js';

describe('createRateLimiter', () => {
  it('allows up to the limit per key, then refuses until the window ends', () => {
    let clock = 0;
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000, now: () => clock });

    expect(limiter.hit('a').allowed).toBe(true);
    expect(limiter.hit('a').allowed).toBe(true);
    const third = limiter.hit('a');
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBe(60);

    // Other keys are counted separately
    expect(limiter.hit('b').allowed).toBe(true);

    clock = 60_000;
    expect(limiter.hit('a').allowed).toBe(true);
  });
});
