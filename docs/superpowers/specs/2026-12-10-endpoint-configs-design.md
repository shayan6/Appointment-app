# Design: endpoint configs and one routes file (API)

2026-12-10 · status: draft for approval

## Intent

Make the API's HTTP layer uniform and easy to scan, the way Shayan knows it from Coolbet:

- every endpoint is **one config object** with its handler: `{ method, path, ..., middlewares, handler }`;
- handlers receive a **context object** (`async function handler({ body, query, business, db })`), not Fastify's `request`/`reply`;
- **one `routes.ts`** imports every endpoint, so the whole API is visible in one place.

The why: today each of the 13 `*.routes.ts` plugins repeats the same plumbing in almost every handler (parse the body with Zod, load the business, build "changed by the owner", pass `app.db, app.features, app.messaging` to the service). That repetition is what reads as "too much code". With configs, the plumbing is declared once and each handler shrinks to a call to its service.

## Goals

- All 37 endpoints become endpoint configs, one per file, listed in `apps/api/src/routes.ts`.
- Handlers get a typed context: validated `body`/`query`/`params`, the business and login where the endpoint has them, and the app's services.
- Validation, login, business loading, feature checks and rate limits are declared in the config, not written in handlers.
- **Nothing the apps or tests see changes:** same URLs, methods, status codes, response bodies, error codes and cookies.

## Non-goals

- Correlation ids (`cid`): left out by decision. Request logging stays as it is (Fastify's request id on its own log lines).
- Services, repositories, background tasks, the database: unchanged. Handlers call the same service functions with the same arguments.
- The booking app and the dashboard: unchanged.
- Generating OpenAPI docs from the configs (possible later).

## Anti-goals (a failure even if it works)

- The glue becomes a framework: it should stay around 150 lines, readable in one sitting.
- Handlers grow logic: a handler stays a few lines; business rules stay in services.
- Any change a client could notice (a 404 becoming a 400, a missing header, a different status).
- Rate limits shared across app instances, so tests start hitting each other's `429`s.

## Approaches considered

1. **A small endpoint layer on top of Fastify (chosen).** Configs plus one `registerEndpoints(app, endpoints)` that turns each into a Fastify route. Fastify keeps doing logging, error handling, CORS, cookies and `app.inject` for tests. Cost: about 150 lines of our own glue.
2. **Fastify's own `route({...})` objects.** No glue, but handlers keep `request`/`reply`: it doesn't give the context-object handlers that are the point.
3. **Our own router instead of Fastify.** A rewrite of logging, errors, CORS and cookies for no gain. Ruled out.

Chosen: 1, by Shayan, without correlation ids.

## The design

### The config

`apps/api/src/http/endpoint.ts`:

```ts
export type EndpointConfig<Body, Query, Params, Result> = {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  /** public: anyone · session: logged in · owner: logged in with a business (loads it) */
  access: 'public' | 'session' | 'owner';
  /** Zod schemas; the handler gets the parsed, typed values. */
  validate?: { body?: ZodType<Body>; query?: ZodType<Query>; params?: ZodType<Params> };
  /** Run in order before the handler: rate limits, slug lookup, feature checks. */
  middlewares?: Middleware[];
  /** Success status: 200 unless given (201 for creates, 204 for no body). */
  status?: 200 | 201 | 204;
  handler: (context: HandlerContext<Body, Query, Params>) => Promise<Result>;
};

/** Types the handler's body/query/params from the schemas. */
export function defineEndpoint<Body, Query, Params, Result>(
  config: EndpointConfig<Body, Query, Params, Result>,
): EndpointConfig<Body, Query, Params, Result>;
```

An endpoint file, e.g. `modules/services/endpoints/create-service.endpoint.ts`:

```ts
export const createServiceEndpoint = defineEndpoint({
  method: 'post',
  path: '/services',
  access: 'owner',
  validate: { body: serviceInput },
  status: 201,
  handler: async ({ db, business, body }) => createService(db, business.id, body),
});
```

**Call (Claude's):** validation is a `validate` field rather than a `validateBody` entry in `middlewares`, so the handler's `body` is typed from the schema for free. A middleware in a list can't carry that type to the handler.

### The handler context

```ts
type HandlerContext<Body, Query, Params> = {
  body: Body;
  query: Query;
  params: Params;
  db: Knex;
  features: FeatureService;
  messaging: MessagingService;
  reminders: ReminderService;
  log: FastifyBaseLogger;
  auth: AuthContext | null; // set for session and owner access
  business: BusinessRow | null; // set for owner access, or by the slug middleware
  /** For the few endpoints that need them: cookies (login, logout, session refresh) and health's 503. */
  request: FastifyRequest;
  reply: FastifyReply;
};
```

**Call:** `business` is typed non-null for `access: 'owner'` endpoints (via an overload or a narrowed context type), so handlers don't check it. The exact typing is the builder's choice.

**Call:** a helper `ownerActor(context)` returns the `ChangedBy` the appointment services take, replacing the `owner(request)` function in today's routes.

### Order of work for each request

1. **Access:** `session` and `owner` run today's `requireAuth`; `owner` also loads the business (today's `requireOwnBusiness`, 403 for a platform admin).
2. **Middlewares**, in the order listed.
3. **Validation:** `params` → **404** when invalid (a malformed id or slug can't exist; this is today's rule, from `parseIdParam`, `parseHoldId` and `parseSlug`); `query` and `body` → **400 VALIDATION_ERROR** (today's Zod error handler).
4. **Handler**, then the config's success status. A `204` endpoint returns nothing.

**Keep today's 404s for links:** the manage-link routes (`/public/bookings/:ref...`) answer a missing or wrong `?token=` with the same 404 as an unknown reference, so a reply never says whether a reference exists. Their query schema must not reject a missing token with a 400: the token stays optional in the schema (or is read by the handler as today), and the service's 404 decides.

**Call:** middlewares run before validation, as today: the per-IP limits count bad requests too. The login's per-email limit reads the email from the raw body with the same email schema (no count when it isn't a valid email, as today, where a bad body fails validation before the email limit).

### Middlewares (`apps/api/src/http/middlewares.ts`)

A middleware is a Fastify preHandler, `(request, reply) => Promise<void>`, so today's guards are reused as they are:

- `resolveBusinessFromSlug`: moved from `public.routes.ts`; sets the business from `:slug`, 404 for an unknown or malformed slug.
- `requireFeature(key)`: today's feature guard.
- `rateLimit(options, keyOf)`: **new**. Keeps its limiter **per Fastify app** (a `WeakMap<FastifyInstance, RateLimiter>` inside each middleware), so every `buildApp()` (every test) starts with fresh counts, as today. Endpoints that share one middleware instance share one count, like today's group limit on the four manage-link routes.

### One routes file

`apps/api/src/routes.ts` imports every endpoint and exports them in one list, grouped with a comment per area: health; booking app; customer's own booking; login; dashboard (business, services, opening hours and days off, appointments and slots, customers, reminders). `app.ts` calls `registerEndpoints(app, endpoints)` and no longer registers route plugins or the dashboard group (access in each config replaces the group's `requireAuth` hook).

### Files

- New: `src/http/endpoint.ts` (types, `defineEndpoint`), `src/http/register-endpoints.ts`, `src/http/middlewares.ts`, `src/routes.ts`, and `src/modules/<feature>/endpoints/<verb-noun>.endpoint.ts` × 37.
- Removed: the 13 `src/modules/<feature>/<feature>.routes.ts` files.
- The rate-limit numbers tests import (`LOGIN_RATE_LIMITS`, `PUBLIC_RATE_LIMITS`, `MY_BOOKING_RATE_LIMIT`) move to `src/modules/<feature>/<feature>.rate-limits.ts`; four test imports change path, nothing else in the tests.
- `docs/CODING_STANDARDS.md` §6 (folder structure, layers, an endpoint example) and `docs/PLAN.md`'s repo layout describe the new pattern.

## Testing

- **The 280 API tests are the regression guard.** They call URLs with `app.inject` and check statuses and bodies, so they verify the whole move unchanged; only the four import paths above change.
- **New unit tests** for the glue: validation (400 for body and query, 404 for params), success statuses, middleware order, access (401, 403), and per-app rate limits (two apps don't share counts).
- **A routes test:** 37 endpoints, no duplicate method + path, every path starts with `/`.
- **`npm run smoke`** against a running API: all 27 steps pass, as before.

## Left to the builder

- The exact TypeScript to type `business` non-null for owner endpoints.
- Endpoint file and export names, following `<verb-noun>.endpoint.ts` / `<verbNoun>Endpoint`.
- Whether health's dynamic `503` uses `context.reply` or a small "status from the handler" option. Either is fine if it stays the only such case.
