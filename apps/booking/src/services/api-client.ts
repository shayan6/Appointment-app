import { apiError } from '@appt/shared';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/** An error response from the API, with its HTTP status and error code (e.g. 409 SLOT_TAKEN). */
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

/** True when `error` is an API error response with this code, e.g. ErrorCodes.SLOT_TAKEN. */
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

/**
 * Calls the API and validates the response, so components only ever see trusted,
 * typed data. Throws ApiRequestError for error responses; network failures throw
 * as fetch does.
 */
export async function apiRequest<T = void>(
  path: string,
  options: ApiRequestOptions<T> = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: options.body === undefined ? undefined : { 'content-type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });
  const body: unknown = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    const error = apiError.safeParse(body);
    throw new ApiRequestError(
      response.status,
      error.success ? error.data.error.code : 'UNKNOWN',
      error.success ? error.data.error.message : `Request failed with status ${response.status}`,
    );
  }
  return options.parse ? options.parse(body) : (undefined as T);
}

export function apiGet<T>(
  path: string,
  parse: (data: unknown) => T,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest(path, { parse, signal });
}
