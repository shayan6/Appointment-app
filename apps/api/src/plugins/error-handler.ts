import fp from 'fastify-plugin';
import * as Sentry from '@sentry/node';
import { ZodError } from 'zod';
import { ErrorCodes, type ApiError } from '@appt/contracts';

/** Converts every thrown error into the shared `ApiError` shape. */
export const errorHandler = fp(async (app) => {
  app.setNotFoundHandler((req, reply) => {
    const body: ApiError = {
      error: { code: ErrorCodes.NOT_FOUND, message: `Route ${req.method} ${req.url} not found` },
    };
    return reply.status(404).send(body);
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      const body: ApiError = {
        error: { code: ErrorCodes.VALIDATION, message: 'Invalid request', details: err.flatten() },
      };
      return reply.status(400).send(body);
    }

    const status = err.statusCode ?? 500;
    if (status >= 500) {
      req.log.error({ err }, 'request failed');
      Sentry.captureException(err);
    }

    const body: ApiError = {
      error: {
        code: status >= 500 ? ErrorCodes.INTERNAL : (err.code ?? 'ERROR'),
        message: status >= 500 ? 'Something went wrong' : err.message,
      },
    };
    return reply.status(status).send(body);
  });
});
