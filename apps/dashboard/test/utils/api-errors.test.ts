import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '../../src/services/api-client';
import { apiErrorMessage } from '../../src/utils/api-errors';

describe('apiErrorMessage', () => {
  it("uses the API's message for known problems, and a general one otherwise", () => {
    expect(apiErrorMessage(new ApiRequestError(409, 'CONFLICT', 'The link name is taken'))).toBe(
      'The link name is taken',
    );
    expect(apiErrorMessage(new ApiRequestError(403, 'FEATURE_DISABLED', 'x'))).toContain(
      "isn't switched on",
    );
    expect(apiErrorMessage(new ApiRequestError(400, 'VALIDATION_ERROR', 'Invalid request'))).toBe(
      'Please check the form and try again.',
    );
    expect(apiErrorMessage(new ApiRequestError(500, 'INTERNAL_ERROR', 'boom'))).toContain(
      'connection',
    );
    expect(apiErrorMessage(new TypeError('Failed to fetch'))).toContain('connection');
  });
});
