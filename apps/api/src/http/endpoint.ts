import type { FastifyBaseLogger, FastifyReply, FastifyRequest } from 'fastify';
import type { ZodType, ZodTypeDef } from 'zod';
import type { Knex } from '../db/knex.js';
import type { BusinessRow } from '../db/tables.js';
import type { AuthContext } from '../modules/auth/auth.service.js';
import type { ChangedBy } from '../modules/bookings/bookings.service.js';
import type { FeatureService } from '../modules/features/features.service.js';
import type { MessagingService } from '../modules/messaging/messaging.service.js';
import type { ReminderService } from '../modules/reminders/reminders.service.js';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** public: anyone · session: logged in · owner: logged in with a business, which is loaded */
export type Access = 'public' | 'session' | 'owner';

/** Runs before validation and the handler; throws (e.g. an AppError) to refuse the request. */
export type Middleware = (request: FastifyRequest, reply: FastifyReply) => Promise<void>;

/** A Zod schema whose parsed value is T, whatever it accepts as input. */
type Schema<T> = ZodType<T, ZodTypeDef, unknown>;

/** What a handler gets instead of Fastify's request and reply. */
export type HandlerContext<Body, Query, Params, A extends Access> = {
  body: Body;
  query: Query;
  params: Params;
  db: Knex;
  features: FeatureService;
  messaging: MessagingService;
  reminders: ReminderService;
  log: FastifyBaseLogger;
  /** The login: always there for session and owner endpoints. */
  auth: A extends 'public' ? AuthContext | null : AuthContext;
  /** The owner's business, or the one a middleware resolved (e.g. from the booking link). */
  business: A extends 'owner' ? BusinessRow : BusinessRow | null;
  /** Only for what a return value can't do: cookies, and health's 503. */
  request: FastifyRequest;
  reply: FastifyReply;
};

/** One endpoint: where it is, who may call it, what it accepts, and what it does. */
export type EndpointConfig<
  Body = unknown,
  Query = unknown,
  Params = unknown,
  A extends Access = Access,
> = {
  method: HttpMethod;
  path: string;
  access: A;
  /** The handler gets the parsed values. Invalid params → 404, invalid query or body → 400. */
  validate?: { body?: Schema<Body>; query?: Schema<Query>; params?: Schema<Params> };
  /** Run in order before validation: rate limits, the booking link's business, feature checks. */
  middlewares?: Middleware[];
  /** The success status: 200 unless given. A 204 handler returns nothing. */
  status?: 200 | 201 | 204;
  // Method syntax on purpose: it lets every endpoint go in one list (routes.ts).
  handler(context: HandlerContext<Body, Query, Params, A>): Promise<unknown>;
};

/** Declares an endpoint; types the handler's body, query and params from the schemas. */
export function defineEndpoint<
  Body = unknown,
  Query = unknown,
  Params = unknown,
  A extends Access = Access,
>(config: EndpointConfig<Body, Query, Params, A>): EndpointConfig<Body, Query, Params, A> {
  return config;
}

/** "Changed by this owner", as the appointment services record it. */
export function ownerActor(context: { auth: AuthContext }): ChangedBy {
  return { actor: 'owner', userId: context.auth.userId };
}
