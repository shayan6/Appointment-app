import type { FastifyReply, FastifyRequest } from 'fastify';
import { ErrorCodes } from '@appt/shared';
import { AppError } from '../../utils/errors.js';
import { parseCookies, serializeCookie } from '../../utils/cookies.js';
import { authenticate, type AuthContext } from './auth.service.js';

export const SESSION_COOKIE = 'appt_session';

/**
 * preHandler for every dashboard route: sets `request.auth` from the session cookie,
 * or answers 401. Routes take the business only from `request.auth`, never from the request.
 */
export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = sessionToken(request);
  const result = token ? await authenticate(request.server.db, token) : null;
  if (!token || !result) throw new AppError(401, ErrorCodes.UNAUTHORIZED, 'Please log in');

  request.auth = result.auth;
  if (result.extendedUntil) {
    setSessionCookie(request, reply, token, result.extendedUntil);
  }
}

/** The logged-in user. Only call this in routes that use requireAuth. */
export function requireAuthContext(request: FastifyRequest): AuthContext {
  if (!request.auth) throw new Error('Route needs requireAuth');
  return request.auth;
}

/**
 * The business of the logged-in owner, for routes that work on one business.
 * A platform admin has none, and gets 403.
 */
export function requireBusinessId(request: FastifyRequest): string {
  const { businessId } = requireAuthContext(request);
  if (!businessId) {
    throw new AppError(403, ErrorCodes.FORBIDDEN, 'This account has no business to manage');
  }
  return businessId;
}

export function sessionToken(request: FastifyRequest): string | undefined {
  return parseCookies(request.headers.cookie)[SESSION_COOKIE] || undefined;
}

export function setSessionCookie(
  request: FastifyRequest,
  reply: FastifyReply,
  token: string,
  expiresAt: Date,
): void {
  reply.header(
    'set-cookie',
    serializeCookie(SESSION_COOKIE, token, {
      maxAgeSeconds: (expiresAt.getTime() - Date.now()) / 1000,
      secure: request.server.secureCookies,
    }),
  );
}

export function clearSessionCookie(request: FastifyRequest, reply: FastifyReply): void {
  reply.header(
    'set-cookie',
    serializeCookie(SESSION_COOKIE, '', { maxAgeSeconds: 0, secure: request.server.secureCookies }),
  );
}
