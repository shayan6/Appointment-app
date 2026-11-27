const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/**
 * GETs a path from the API and validates the body with a Zod parser.
 * `credentials: 'include'` sends the login cookie once auth exists (phase D1).
 */
export async function apiGet<T>(path: string, parse: (data: unknown) => T): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { credentials: 'include' });
  return parse(await response.json());
}
