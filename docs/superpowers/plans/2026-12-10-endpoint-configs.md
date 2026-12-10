# Endpoint Configs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the API's 13 Fastify route plugins with 37 endpoint config objects (one file each, context-object handlers) listed in one `routes.ts`, without changing anything a client can see.

**Architecture:** A small layer in `apps/api/src/http/` (types, `defineEndpoint`, `registerEndpoints`, middlewares) turns each config into a Fastify route: access check → middlewares → validation → handler → success status. Services, repositories, jobs and the database are untouched. Areas move over one task at a time; old plugins and new endpoints run side by side until the last task.

**Tech Stack:** Node 22, Fastify 5, Zod 3, Knex, Vitest, TypeScript strict.

**Spec:** `docs/superpowers/specs/2026-12-10-endpoint-configs-design.md`

## Global Constraints

- No visible change: same URLs, methods, status codes, response bodies, error codes (`{ error: { code, message } }`), headers (`Retry-After`) and cookies.
- Invalid **path params → 404 NOT_FOUND**; invalid **query or body → 400 VALIDATION_ERROR**; params are checked before query and body.
- A missing or wrong manage-link `?token=` stays a **404**, like an unknown reference.
- Rate-limit counts are **per Fastify app** (per `buildApp()`); endpoints sharing one middleware instance share one count.
- Order for every request: access → `middlewares` (in order) → validation → handler → `status` (default 200).
- Handlers stay a few lines and call the existing service functions with the existing arguments. No business rules in handlers.
- The glue in `src/http/` stays around 150 lines.
- Coding standards apply (`docs/CODING_STANDARDS.md`): `type` not `interface` in the API, `function` declarations, `.js` import extensions, named exports, tests in `apps/api/test/` mirroring `src/`.
- Tests need Postgres: `npm run db:up && npm run db:migrate` before `npm test`.

## Review Focus

1. A malformed `:id` on a route that also has a body (e.g. `PATCH /appointments/not-a-uuid` with an invalid body) → 404, not 400 (params first). Test in Task 6.
2. `GET /public/bookings/:ref` with no `?token=` at all → 404, same as a wrong token. Test in Task 4.
3. The four manage-link endpoints share one per-IP count, and two `buildApp()` instances don't share counts. Tests in Tasks 2 and 4.
4. A `POST` with no body at all on an endpoint with `validate.body` → 400 VALIDATION_ERROR, not 500. Test in Task 1.
5. An owner endpoint called by a platform admin (logged in, no business) → 403 FORBIDDEN. Test in Task 5.

---

### Task 1: The endpoint layer

**Files:**

- Create: `apps/api/src/http/endpoint.ts`
- Create: `apps/api/src/http/register-endpoints.ts`
- Test: `apps/api/test/unit/http/register-endpoints.test.ts`

**Interfaces:**

- Produces (in `endpoint.ts`):
  ```ts
  export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';
  export type Access = 'public' | 'session' | 'owner';
  export type Middleware = (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  export type HandlerContext<Body, Query, Params, A extends Access> = {
    body: Body;
    query: Query;
    params: Params;
    db: Knex;
    features: FeatureService;
    messaging: MessagingService;
    reminders: ReminderService;
    log: FastifyBaseLogger;
    auth: A extends 'public' ? AuthContext | null : AuthContext;
    business: A extends 'owner' ? BusinessRow : BusinessRow | null;
    request: FastifyRequest;
    reply: FastifyReply;
  };
  export type EndpointConfig<
    Body = unknown,
    Query = unknown,
    Params = unknown,
    A extends Access = Access,
  > = {
    method: HttpMethod;
    path: string;
    access: A;
    validate?: { body?: ZodType<Body>; query?: ZodType<Query>; params?: ZodType<Params> };
    middlewares?: Middleware[];
    status?: 200 | 201 | 204;
    handler: (context: HandlerContext<Body, Query, Params, A>) => Promise<unknown>;
  };
  export function defineEndpoint<Body, Query, Params, A extends Access>(
    config: EndpointConfig<Body, Query, Params, A>,
  ): EndpointConfig<Body, Query, Params, A>;
  /** The ChangedBy the appointment services take, for owner endpoints. */
  export function ownerActor(context: { auth: AuthContext }): ChangedBy;
  ```
- Produces (in `register-endpoints.ts`): `export function registerEndpoints(app: FastifyInstance, endpoints: readonly EndpointConfig<any, any, any, any>[]): void` (one `eslint-disable-next-line` for the `any`s, with a reason).
- Consumes: `requireAuth`, `requireBusinessId` (`modules/auth/auth.guard.ts`), `findBusinessById` (`modules/businesses/businesses.repository.ts`), `AppError`, `ErrorCodes.NOT_FOUND`.

- [ ] **Step 1: Write the failing tests**

Build the app with the fake database from `test/integration/app.test.ts` (copy its `fakeDb` helper into the test file), then register probe endpoints on it before the first `inject`.

```ts
describe('registerEndpoints', () => {
  it('gives the handler the parsed body, query and params', async () => {
    // probe: post /probe/:id, access public, validate { params: z.object({ id: z.string().uuid() }),
    // query: z.object({ n: z.coerce.number() }), body: z.object({ name: z.string() }) },
    // handler returns { id: params.id, n: query.n, name: body.name }
    // inject /probe/<uuid>?n=2 with { name: 'a' } → 200, { id, n: 2, name: 'a' }
  });
  it('answers 404 NOT_FOUND for invalid path params, before checking the body', async () => {
    // inject /probe/not-a-uuid with body {} → 404, error.code 'NOT_FOUND'
  });
  it('answers 400 VALIDATION_ERROR for an invalid or missing body', async () => {
    // inject /probe/<uuid>?n=2 with {} → 400 'VALIDATION_ERROR'; with no payload at all → 400
  });
  it('answers 400 VALIDATION_ERROR for an invalid query', async () => {
    // ?n=abc → 400 'VALIDATION_ERROR'
  });
  it('uses the configured success status', async () => {
    // status 201 probe → 201 with body; status 204 probe returning undefined → 204, empty body
  });
  it('runs middlewares in order, before validation', async () => {
    // two middlewares push 'a', 'b' into an array; body invalid → 400, array is ['a', 'b']
  });
  it('refuses session and owner endpoints without a login', async () => {
    // access 'session' and 'owner' probes, no cookie → 401 'UNAUTHORIZED'
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -w @appt/api -- test/unit/http/register-endpoints.test.ts`
Expected: FAIL, `Cannot find module '../../../src/http/register-endpoints.js'`.

- [ ] **Step 3: Implement `endpoint.ts` and `register-endpoints.ts`**

`registerEndpoints` calls `app.route({ method, url: path, preHandler: [...accessGuards, ...middlewares], handler })` per endpoint. Access guards: `session` → `requireAuth`; `owner` → `requireAuth` then a guard that sets `request.business` from `findBusinessById(request.server.db, requireBusinessId(request))` (404 if missing). The route handler parses `params` (failure → `AppError(404, NOT_FOUND, 'Not found')`), then `query` and `body` with `.parse` (Zod errors reach the existing error handler as 400), builds the context from `request.server` and `request`, awaits the handler, and sends with `reply.status(config.status ?? 200)`; for 204, `send()` with no body.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -w @appt/api -- test/unit/http/register-endpoints.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/http apps/api/test/unit/http
git commit -m "feat(api): endpoint configs and registerEndpoints"
```

### Task 2: Middlewares

**Files:**

- Create: `apps/api/src/http/middlewares.ts`
- Test: `apps/api/test/unit/http/middlewares.test.ts`

**Interfaces:**

- Consumes: `Middleware` (Task 1), `createRateLimiter`, `enforceRateLimit` (`utils/rate-limiter.ts`).
- Produces:

  ```ts
  /** A per-app rate limit. Endpoints given the same middleware share one count. */
  export function rateLimit(
    options: { limit: number; windowMs: number },
    keyOf: (request: FastifyRequest) => string | null,
  ): Middleware;
  ```

  `keyOf` returning `null` means "don't count this request" (used for the login's per-email limit when the email is invalid).

- [ ] **Step 1: Write the failing tests**

```ts
describe('rateLimit', () => {
  it('refuses with 429 RATE_LIMITED and Retry-After once over the limit', async () => {
    // limit 2: third inject → 429, header 'retry-after' present
  });
  it('keeps separate counts for separate apps', async () => {
    // same middleware on two buildApp() instances: 2 hits on app A, then app B still 200
  });
  it('shares one count between endpoints given the same middleware', async () => {
    // limit 2, endpoints /x and /y share it: /x, /y → 200, /x → 429
  });
  it('does not count a request whose key is null', async () => {
    // keyOf returns null: 5 hits on limit 1 → all 200
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npm test -w @appt/api -- test/unit/http/middlewares.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `rateLimit` in `middlewares.ts`**

A `WeakMap<FastifyInstance, RateLimiter>` per middleware; the limiter for `request.server` is created on first use.

- [ ] **Step 4: Run to verify they pass**

Run: `npm test -w @appt/api -- test/unit/http/middlewares.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/http/middlewares.ts apps/api/test/unit/http/middlewares.test.ts
git commit -m "feat(api): per-app rate limit middleware"
```

### Task 3: `routes.ts`, health and login

**Files:**

- Create: `apps/api/src/routes.ts`
- Create: `apps/api/src/modules/health/endpoints/get-health.endpoint.ts`
- Create: `apps/api/src/modules/auth/endpoints/{log-in,log-out,get-me}.endpoint.ts`
- Create: `apps/api/src/modules/auth/auth.rate-limits.ts` (moves `LOGIN_RATE_LIMITS`)
- Modify: `apps/api/src/app.ts` (call `registerEndpoints(app, endpoints)`; stop registering `healthRoutes`, `authRoutes`)
- Delete: `apps/api/src/modules/health/health.routes.ts`, `apps/api/src/modules/auth/auth.routes.ts`
- Modify: `apps/api/test/integration/auth.test.ts` (import `LOGIN_RATE_LIMITS` from `auth.rate-limits.js`)
- Test: `apps/api/test/unit/routes.test.ts`

**Interfaces:**

- Consumes: `defineEndpoint`, `registerEndpoints` (Task 1), `rateLimit` (Task 2).
- Produces: `export const endpoints: readonly EndpointConfig<any, any, any, any>[]` in `routes.ts`, grouped by area with a comment per group. Later tasks append their endpoints to it.

| Endpoint            | Config                                                                                                                                                                                                                                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`       | public; handler sets `reply.status(503)` when the database check fails, as today                                                                                                                                                                                                                                             |
| `POST /auth/login`  | public; `validate.body: loginRequest`; middlewares: `rateLimit(LOGIN_RATE_LIMITS.perIp, (r) => r.ip)`, then `rateLimit(LOGIN_RATE_LIMITS.perEmail, emailFromBody)` where `emailFromBody` returns `email.safeParse(body.email)` data or `null`; handler sets the session cookie with `context.reply` and returns `getMe(...)` |
| `POST /auth/logout` | public; `status: 204`; handler clears the cookie                                                                                                                                                                                                                                                                             |
| `GET /auth/me`      | session                                                                                                                                                                                                                                                                                                                      |

- [ ] **Step 1: Write the failing test**

```ts
describe('routes', () => {
  it('has no two endpoints with the same method and path', () => {
    const keys = endpoints.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('gives every endpoint a path from the root', () => {
    for (const e of endpoints) expect(e.path.startsWith('/')).toBe(true);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -w @appt/api -- test/unit/routes.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Create the four endpoint files, `auth.rate-limits.ts` and `routes.ts`; update `app.ts`; delete the two plugin files; fix the test import**

- [ ] **Step 4: Run the new test and the area's existing tests**

Run: `npm test -w @appt/api -- test/unit/routes.test.ts test/integration/auth.test.ts test/integration/app.test.ts`
Expected: PASS, with no test changed other than the import path.

- [ ] **Step 5: Commit**

```bash
git add -A apps/api
git commit -m "refactor(api): health and login as endpoint configs, routes.ts"
```

### Task 4: Booking app and the customer's own booking

**Files:**

- Create: `apps/api/src/modules/public/endpoints/{get-booking-page,get-public-slots,hold-time,release-hold,confirm-booking}.endpoint.ts`
- Create: `apps/api/src/modules/my-booking/endpoints/{get-my-booking,get-my-booking-slots,cancel-my-booking,reschedule-my-booking}.endpoint.ts`
- Create: `apps/api/src/modules/public/public.rate-limits.ts`, `apps/api/src/modules/my-booking/my-booking.rate-limits.ts`
- Modify: `apps/api/src/http/middlewares.ts` (move `resolveBusinessFromSlug` here from `public.routes.ts`)
- Modify: `apps/api/src/routes.ts`, `apps/api/src/app.ts`
- Delete: `apps/api/src/modules/public/public.routes.ts`, `apps/api/src/modules/my-booking/my-booking.routes.ts`
- Modify: test imports in `features.test.ts` (`resolveBusinessFromSlug` from `http/middlewares.js`), `public-booking.test.ts`, `my-booking.test.ts` (rate limits from the new files)
- Test: `apps/api/test/integration/my-booking.test.ts` (add one test)

**Interfaces:**

- Consumes: Tasks 1–2.
- Produces: `export async function resolveBusinessFromSlug(request: FastifyRequest): Promise<void>` in `http/middlewares.ts` (same behaviour as today: 404 for unknown or malformed slug).

Notes:

- `:holdId` params: `z.object({ holdId: z.string().uuid() })`, so a malformed id is a 404 via the layer (today's `parseHoldId`).
- Holds and confirm keep today's limits and keys: `holdsPerIp` keyed `ip:${ip}`, `confirmsPerIp` keyed `ip:${ip}`, `confirmsPerPhone` keyed `${business.id}:${normalizePhone(body.phone)}` (runs after `resolveBusinessFromSlug`; reads the raw body, `null` when the phone isn't valid).
- Manage link: one shared `rateLimit(MY_BOOKING_RATE_LIMIT, (r) => \`ip:${r.ip}\`)`instance on all four endpoints. The token is **not** in`validate.query`as a required field: use`manageTokenQuery.partial()`(and`manageSlotsQuery`with the token optional) and pass`token ?? ''` to the service, so a missing token is the service's 404.

- [ ] **Step 1: Write the failing test** (in `my-booking.test.ts`)

```ts
it('answers a link with no token at all like a wrong one', async () => {
  // a real booking's ref with no ?token= → 404 'NOT_FOUND', same body as ?token=wrong
});
it('shares one per-address count across the manage-link routes', async () => {
  // MY_BOOKING_RATE_LIMIT.limit hits spread over GET details and GET slots → next request 429
});
```

- [ ] **Step 2: Run to verify** — the first passes today (guard against regression), the second too; both must still pass after the move.

Run: `npm test -w @appt/api -- test/integration/my-booking.test.ts`
Expected: PASS before the move.

- [ ] **Step 3: Create the nine endpoint files and the rate-limit files; move `resolveBusinessFromSlug`; update `routes.ts` and `app.ts`; delete the two plugins; fix the three test imports**

- [ ] **Step 4: Run the area's tests**

Run: `npm test -w @appt/api -- test/integration/public.test.ts test/integration/public-booking.test.ts test/integration/slots.test.ts test/integration/my-booking.test.ts test/integration/features.test.ts test/integration/messaging.test.ts test/unit/routes.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A apps/api
git commit -m "refactor(api): booking app and manage-link endpoints as configs"
```

### Task 5: Dashboard setup: business, services, opening hours, days off

**Files:**

- Create: `apps/api/src/modules/businesses/endpoints/{get-business,update-business}.endpoint.ts`
- Create: `apps/api/src/modules/services/endpoints/{list-services,create-service,update-service,delete-service}.endpoint.ts`
- Create: `apps/api/src/modules/schedule/endpoints/{get-opening-hours,set-opening-hours,list-time-off,add-time-off,delete-time-off}.endpoint.ts`
- Modify: `apps/api/src/routes.ts`, `apps/api/src/app.ts`
- Delete: `businesses.routes.ts`, `services.routes.ts`, `schedule.routes.ts`
- Test: `apps/api/test/integration/setup.test.ts` (add one test)

All eleven are `access: 'owner'`. `:id` params use `z.object({ id: z.string().uuid() })` (a shared `idParams` in `utils/params.ts`, replacing `parseIdParam`'s schema). Statuses: `POST /services` 201, `POST /time-off` 201, `DELETE /time-off/:id` 204.

- [ ] **Step 1: Write the failing test** (in `setup.test.ts`)

```ts
it('refuses the setup pages to a platform admin, who has no business', async () => {
  // a user row with role 'platform_admin', businessId null; log in; GET /services → 403 'FORBIDDEN'
});
```

- [ ] **Step 2: Run it** — passes today; it guards the `owner` access guard.

Run: `npm test -w @appt/api -- test/integration/setup.test.ts`
Expected: PASS.

- [ ] **Step 3: Create the eleven endpoint files; update `routes.ts` and `app.ts`; delete the three plugins**

- [ ] **Step 4: Run the area's tests**

Run: `npm test -w @appt/api -- test/integration/setup.test.ts test/integration/onboarding.test.ts test/unit/routes.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A apps/api
git commit -m "refactor(api): dashboard setup endpoints as configs"
```

### Task 6: Appointments, slots and customers

**Files:**

- Create: `apps/api/src/modules/appointments/endpoints/{list-appointments,get-appointment,change-appointment-status,reschedule-appointment,book-manually,get-owner-slots}.endpoint.ts`
- Create: `apps/api/src/modules/customers/endpoints/{search-customers,get-customer}.endpoint.ts`
- Modify: `apps/api/src/routes.ts`, `apps/api/src/app.ts`
- Delete: `appointments.routes.ts`, `customers.routes.ts`
- Test: `apps/api/test/integration/appointments.test.ts` (add one test)

All eight are `access: 'owner'`. Handlers pass `changedBy: ownerActor(context)` where today's routes call `owner(request)`. `POST /appointments` is 201. `PATCH /appointments/:id` passes `reason` only for `cancelled`, as today.

- [ ] **Step 1: Write the failing test** (in `appointments.test.ts`)

```ts
it('answers a malformed appointment id with 404 even when the body is also wrong', async () => {
  // logged-in owner: PATCH /appointments/not-a-uuid with { status: 'nonsense' } → 404 'NOT_FOUND'
});
```

- [ ] **Step 2: Run it** — passes today; it pins the params-before-body order.

Run: `npm test -w @appt/api -- test/integration/appointments.test.ts`
Expected: PASS.

- [ ] **Step 3: Create the eight endpoint files; update `routes.ts` and `app.ts`; delete the two plugins**

- [ ] **Step 4: Run the area's tests**

Run: `npm test -w @appt/api -- test/integration/appointments.test.ts test/integration/messaging.test.ts test/integration/messaging-booking-rules.test.ts test/unit/routes.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A apps/api
git commit -m "refactor(api): appointment and customer endpoints as configs"
```

### Task 7: Reminders, and remove the old wiring

**Files:**

- Create: `apps/api/src/modules/reminders/endpoints/{get-reminder-settings,update-reminder-settings,preview-reminder,list-day-reminders,retry-reminder}.endpoint.ts`
- Modify: `apps/api/src/routes.ts`; `apps/api/src/app.ts` (remove the dashboard group plugin and every remaining route-plugin import; only `registerEndpoints(app, endpoints)` remains)
- Delete: `apps/api/src/modules/reminders/reminders.routes.ts`
- Test: `apps/api/test/unit/routes.test.ts` (add one test)

All five are `access: 'owner'`.

- [ ] **Step 1: Write the failing test**

```ts
it('lists all 37 endpoints', () => {
  expect(endpoints).toHaveLength(37);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -w @appt/api -- test/unit/routes.test.ts`
Expected: FAIL, `expected 32 to have length 37`.

- [ ] **Step 3: Create the five endpoint files; update `routes.ts`; strip `app.ts`; delete the plugin**

Check: `git grep -n "routes.js'" apps/api/src` prints nothing.

- [ ] **Step 4: Run the whole API suite**

Run: `npm test -w @appt/api`
Expected: PASS, every test (about 280 before this plan, plus the new ones).

- [ ] **Step 5: Commit**

```bash
git add -A apps/api
git commit -m "refactor(api): reminder endpoints as configs; routes.ts is the only route list"
```

### Task 8: Docs and the full check

**Files:**

- Modify: `docs/CODING_STANDARDS.md` §6 "Folder structure" and "Layers" (endpoints instead of `<feature>.routes.ts`; the config example from the spec; "handlers stay a few lines")
- Modify: `docs/PLAN.md` "Repo layout" (`src/http/`, `src/routes.ts`, `modules/<feature>/endpoints/`)
- Modify: `docs/superpowers/specs/2026-12-10-endpoint-configs-design.md` (status: done)

- [ ] **Step 1: Update the three docs**

- [ ] **Step 2: Run every check CI runs**

Run: `npm run format:check && npm run lint && npm run typecheck && npm test`
Expected: all pass, in all four packages.

- [ ] **Step 3: Smoke test a running API**

Run: `npm run dev` in one terminal, then `npm run smoke` in another.
Expected: `All steps passed.` (27 steps).

- [ ] **Step 4: Commit**

```bash
git add docs
git commit -m "docs: endpoint configs in the coding standards and plan"
```
