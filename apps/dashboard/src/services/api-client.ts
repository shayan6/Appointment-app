import { apiError } from '@appt/shared';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/** An error response from the API, with its HTTP status and error code (e.g. 401 UNAUTHORIZED). */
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

/** True when `error` is an API error response with this code, e.g. ErrorCodes.INVALID_CREDENTIALS. */
export function isApiError(error: unknown, code: string): error is ApiRequestError {
  return error instanceof ApiRequestError && error.code === code;
}

export interface ApiRequestOptions<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Validates the response body (a Zod schema's `parse`). Omit for responses without a body. */
  parse?: (data: unknown) => T;
  signal?: AbortSignal;
}

let onUnauthorized: (() => void) | null = null;

/**
 * Called whenever the API answers 401 (the session ended), so the app can show the
 * login page. Login itself answers 401 for a wrong password; that one isn't reported.
 */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

/**
 * Calls the API with the login cookie and validates the response, so screens only
 * ever see trusted, typed data. Throws ApiRequestError for error responses.
 */
export async function apiRequest<T = void>(
  path: string,
  options: ApiRequestOptions<T> = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers: options.body === undefined ? undefined : { 'content-type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });
  const body: unknown = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    const error = apiError.safeParse(body);
    const requestError = new ApiRequestError(
      response.status,
      error.success ? error.data.error.code : 'UNKNOWN',
      error.success ? error.data.error.message : `Request failed with status ${response.status}`,
    );
    if (response.status === 401 && requestError.code !== 'INVALID_CREDENTIALS') onUnauthorized?.();
    throw requestError;
  }
  return options.parse ? options.parse(body) : (undefined as T);
}
