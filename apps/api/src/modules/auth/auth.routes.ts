import type { FastifyInstance } from 'fastify';
import { loginRequest } from '@appt/shared';
import { createRateLimiter, enforceRateLimit } from '../../utils/rate-limiter.js';
import {
  clearSessionCookie,
  requireAuth,
  requireAuthContext,
  sessionToken,
  setSessionCookie,
} from './auth.guard.js';
import { getMe, login, logout } from './auth.service.js';

/** Slows down password guessing: per account, and per address for many accounts. */
export const LOGIN_RATE_LIMITS = {
  perEmail: { limit: 5, windowMs: 60_000 },
  perIp: { limit: 20, windowMs: 60_000 },
};

/** Login for the dashboard. Sessions are an httpOnly cookie; the token never reaches JavaScript. */
export async function authRoutes(app: FastifyInstance) {
  const loginsPerEmail = createRateLimiter(LOGIN_RATE_LIMITS.perEmail);
  const loginsPerIp = createRateLimiter(LOGIN_RATE_LIMITS.perIp);

  app.post('/auth/login', async (request, reply) => {
    enforceRateLimit(loginsPerIp, request.ip, reply);
    const body = loginRequest.parse(request.body);
    enforceRateLimit(loginsPerEmail, body.email, reply);

    const session = await login(app.db, body);
    setSessionCookie(request, reply, session.token, session.expiresAt);
    return getMe(app.db, app.features, session.auth);
  });

  app.post('/auth/logout', async (request, reply) => {
    const token = sessionToken(request);
    if (token) await logout(app.db, token);
    clearSessionCookie(request, reply);
    return reply.status(204).send();
  });

  app.get('/auth/me', { preHandler: requireAuth }, async (request) => {
    return getMe(app.db, app.features, requireAuthContext(request));
  });
}
