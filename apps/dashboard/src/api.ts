import { healthResponse, type HealthResponse } from '@appt/contracts';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/** Thin fetch wrapper; session cookie is sent with every request once auth lands (Phase 2). */
export async function apiGet<T>(path: string, parse: (data: unknown) => T): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { credentials: 'include' });
  return parse(await res.json());
}

export const getHealth = (): Promise<HealthResponse> => apiGet('/health', (d) => healthResponse.parse(d));
