import { healthResponse, type HealthResponse } from '@appt/shared';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/** Small fetch wrapper. `credentials: 'include'` sends the login cookie once auth exists (Phase 2). */
export async function apiGet<T>(path: string, parse: (data: unknown) => T): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { credentials: 'include' });
  return parse(await res.json());
}

export const getHealth = (): Promise<HealthResponse> =>
  apiGet('/health', (d) => healthResponse.parse(d));
