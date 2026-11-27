import { createContext } from 'react';
import type { LoginRequest, MeResponse } from '@appt/shared';

export type AuthState =
  | { status: 'loading' }
  | { status: 'logged-out'; reason: 'not-logged-in' | 'session-ended' | 'logged-out' }
  | { status: 'logged-in'; me: MeResponse };

export interface AuthContextValue {
  state: AuthState;
  /** Throws the API error (e.g. INVALID_CREDENTIALS) for the login form to show. */
  logIn: (credentials: LoginRequest) => Promise<void>;
  logOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
