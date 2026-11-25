import { healthResponse, type HealthResponse } from '@appt/shared';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/**
 * GET a path from the API and validate the body with a Zod parser.
 * `credentials: 'include'` sends the login cookie once auth exists.
 */
export async function apiGet<T>(path: string, parse: (data: unknown) => T): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { credentials: 'include' });
  return parse(await response.json());
}

export function getHealth(): Promise<HealthResponse> {
  return apiGet('/health', (data) => healthResponse.parse(data));
}
