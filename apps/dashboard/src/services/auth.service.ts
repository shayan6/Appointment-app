import { meResponse, type LoginRequest, type MeResponse } from '@appt/shared';
import { apiRequest } from './api-client';

/** Starts a session (the API sets the login cookie) and returns who logged in. */
export function login(credentials: LoginRequest): Promise<MeResponse> {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: credentials,
    parse: (data) => meResponse.parse(data),
  });
}

export function logout(): Promise<void> {
  return apiRequest('/auth/logout', { method: 'POST' });
}

/** The logged-in owner, their business and its features. 401 when not logged in. */
export function getMe(signal?: AbortSignal): Promise<MeResponse> {
  return apiRequest('/auth/me', { parse: (data) => meResponse.parse(data), signal });
}
