import { describe, expect, it } from 'vitest';
import { retryDelayMinutes } from '../../../../src/modules/messaging/retry-policy.js';

describe('retryDelayMinutes', () => {
  it('waits 1 minute after the first failure and 5 after the second', () => {
    expect(retryDelayMinutes(1)).toBe(1);
    expect(retryDelayMinutes(2)).toBe(5);
  });

  it('gives up after the third', () => {
    expect(retryDelayMinutes(3)).toBeNull();
    expect(retryDelayMinutes(4)).toBeNull();
  });
});
