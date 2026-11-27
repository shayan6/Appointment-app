import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '../../src/services/api-client';
import { loginErrorMessage } from '../../src/utils/login-errors';

describe('loginErrorMessage', () => {
  it('explains a wrong password, too many attempts, and anything else', () => {
    expect(loginErrorMessage(new ApiRequestError(401, 'INVALID_CREDENTIALS', ''))).toBe(
      'Wrong email or password.',
    );
    expect(loginErrorMessage(new ApiRequestError(429, 'RATE_LIMITED', ''))).toContain(
      'Too many attempts',
    );
    expect(loginErrorMessage(new TypeError('Failed to fetch'))).toContain('connection');
  });
});
