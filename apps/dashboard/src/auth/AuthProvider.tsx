import { useEffect, useState, type ReactNode } from 'react';
import type { LoginRequest } from '@appt/shared';
import { ApiRequestError, setUnauthorizedHandler } from '../services/api-client';
import * as authService from '../services/auth.service';
import { AuthContext, type AuthState } from './auth-context';

export interface AuthProviderProps {
  children: ReactNode;
}

/**
 * Knows who is logged in. Asks the API once on start (`/auth/me`); afterwards any
 * 401 from the API means the session ended, and the app goes back to the login page.
 */
export function AuthProvider({ children }: AuthProviderProps) {
  async function logIn(credentials: LoginRequest) {
    const me = await authService.login(credentials);
    setState({ status: 'logged-in', me });
  }

  async function logOut() {
    try {
      await authService.logout();
    } finally {
      setState({ status: 'logged-out', reason: 'logged-out' });
    }
  }

  async function refresh() {
    const me = await authService.getMe();
    setState({ status: 'logged-in', me });
  }

  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    authService.getMe(controller.signal).then(
      (me) => setState({ status: 'logged-in', me }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        if (!(error instanceof ApiRequestError && error.status === 401)) {
          console.error('Could not check the session', error);
        }
        setState({ status: 'logged-out', reason: 'not-logged-in' });
      },
    );
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setState((previous) =>
        previous.status === 'logged-in'
          ? { status: 'logged-out', reason: 'session-ended' }
          : previous,
      );
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  return <AuthContext value={{ state, logIn, logOut, refresh }}>{children}</AuthContext>;
}
