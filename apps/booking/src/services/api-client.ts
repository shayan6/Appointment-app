import { apiError } from '@appt/shared';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/** An error response from the API, with its HTTP status and error code (e.g. 404 NOT_FOUND). */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

/**
 * GETs a path from the API and validates the body with a Zod parser, so
 * components only ever see trusted, typed data.
 * Throws ApiRequestError for error responses; network failures throw as fetch does.
 */
export async function apiGet<T>(
  path: string,
  parse: (data: unknown) => T,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { signal });
  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = apiError.safeParse(body);
    throw new ApiRequestError(
      response.status,
      error.success ? error.data.error.code : 'UNKNOWN',
      error.success ? error.data.error.message : `Request failed with status ${response.status}`,
    );
  }
  return parse(body);
}
