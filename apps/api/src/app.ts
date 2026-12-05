import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import { ZodError } from 'zod';
import { ErrorCodes, type ApiError } from '@appt/shared';
import type { Knex } from './db/knex.js';
import type { BusinessRow } from './db/tables.js';
import { AppError } from './utils/errors.js';
import type { AuthContext } from './modules/auth/auth.service.js';
import { appointmentRoutes } from './modules/appointments/appointments.routes.js';
import { requireAuth } from './modules/auth/auth.guard.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { businessRoutes } from './modules/businesses/businesses.routes.js';
import { customerRoutes } from './modules/customers/customers.routes.js';
import { createFeatureService, type FeatureService } from './modules/features/features.service.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { createFakeAdapter, type MessageAdapters } from './modules/messaging/messaging.adapters.js';
import {
  createMessagingService,
  type MessagingService,
} from './modules/messaging/messaging.service.js';
import { myBookingRoutes } from './modules/my-booking/my-booking.routes.js';
import {
  createReminderService,
  type ReminderService,
} from './modules/reminders/reminders.service.js';
import { publicRoutes } from './modules/public/public.routes.js';
import { reminderRoutes } from './modules/reminders/reminders.routes.js';
import { scheduleRoutes } from './modules/schedule/schedule.routes.js';
import { serviceRoutes } from './modules/services/services.routes.js';

declare module 'fastify' {
  // Module augmentation has to use `interface` (declaration merging).
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface FastifyInstance {
    db: Knex;
    features: FeatureService;
    messaging: MessagingService;
    reminders: ReminderService;
    /** Session cookies only over HTTPS (production). */
    secureCookies: boolean;
  }
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface FastifyRequest {
    /** The business (tenant) this request is for, once a route has resolved it. */
    business: BusinessRow | null;
    /** The logged-in dashboard user, set by requireAuth. */
    auth: AuthContext | null;
  }
}

export type AppOptions = {
  db: Knex;
  corsOrigins: string[];
  /** Also allow any http://localhost:<port> (and 127.0.0.1) origin. For development only. */
  allowLocalhostOrigins?: boolean;
  logLevel?: string;
  prettyLogs?: boolean;
  /** Mark the session cookie Secure (HTTPS only). On in production. */
  secureCookies?: boolean;
  /** How messages and reminders go out, per channel. A channel not given is fake: logged, not sent. */
  messageAdapters?: Partial<MessageAdapters>;
  /** Where the booking app runs, for manage links in messages. */
  bookingAppUrl?: string;
};

/** http(s)://localhost, 127.0.0.1 or [::1], on any port. */
export const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** Builds the app without starting it, so tests can call `app.inject()`. */
export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: opts.logLevel ?? 'info',
      ...(opts.prettyLogs ? { transport: { target: 'pino-pretty' } } : {}),
    },
    trustProxy: true,
  });

  app.decorate('db', opts.db);
  const features = createFeatureService(opts.db, { log: app.log });
  app.decorate('features', features);
  const adapters: MessageAdapters = {
    whatsapp: opts.messageAdapters?.whatsapp ?? createFakeAdapter('whatsapp', app.log),
    sms: opts.messageAdapters?.sms ?? createFakeAdapter('sms', app.log),
  };
  app.decorate(
    'messaging',
    createMessagingService({
      db: opts.db,
      features,
      adapters,
      bookingAppUrl: opts.bookingAppUrl ?? 'http://localhost:3000',
      log: app.log,
    }),
  );
  app.decorate(
    'reminders',
    createReminderService({ db: opts.db, features, adapters, log: app.log }),
  );
  app.decorate('secureCookies', opts.secureCookies ?? false);
  app.decorateRequest('business', null);
  app.decorateRequest('auth', null);
  await app.register(cors, {
    origin: opts.allowLocalhostOrigins ? [...opts.corsOrigins, LOCALHOST_ORIGIN] : opts.corsOrigins,
    // The plugin allows only GET, HEAD and POST by default; the apps also release holds
    // (DELETE) and, from the dashboard, edit and cancel (PATCH, PUT).
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  });

  // Every error leaves the API in the same shape: { error: { code, message } }.
  app.setErrorHandler<FastifyError | ZodError | AppError>((err, req, reply) => {
    if (err instanceof AppError) {
      const body: ApiError = { error: { code: err.code, message: err.message } };
      return reply.status(err.statusCode).send(body);
    }
    if (err instanceof ZodError) {
      const body: ApiError = {
        error: { code: ErrorCodes.VALIDATION, message: 'Invalid request', details: err.flatten() },
      };
      return reply.status(400).send(body);
    }
    // Fastify's own errors (e.g. malformed JSON body) carry a statusCode; anything else is a bug.
    const status = err.statusCode ?? 500;
    if (status >= 500) req.log.error({ err }, 'request failed');
    const body: ApiError = {
      error: {
        code: status >= 500 ? ErrorCodes.INTERNAL : ErrorCodes.BAD_REQUEST,
        message: status >= 500 ? 'Something went wrong' : err.message,
      },
    };
    return reply.status(status).send(body);
  });

  app.setNotFoundHandler((req, reply) => {
    const body: ApiError = {
      error: { code: ErrorCodes.NOT_FOUND, message: `Route ${req.method} ${req.url} not found` },
    };
    return reply.status(404).send(body);
  });

  await app.register(healthRoutes);
  await app.register(publicRoutes);
  await app.register(myBookingRoutes);
  await app.register(authRoutes);

  // The dashboard: every route needs a login, and works on the logged-in owner's business.
  await app.register(async (dashboard) => {
    dashboard.addHook('preHandler', requireAuth);
    await dashboard.register(businessRoutes);
    await dashboard.register(serviceRoutes);
    await dashboard.register(scheduleRoutes);
    await dashboard.register(appointmentRoutes);
    await dashboard.register(customerRoutes);
    await dashboard.register(reminderRoutes);
  });
  return app;
}
