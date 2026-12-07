# Appointment app

Customers book through a shared link (WhatsApp or QR code) and get a reminder the day before. The business manages bookings from a dashboard. Built for a few hundred to a few thousand users, so it stays simple: one API, one Postgres database, two small frontends.

## Structure

```
apps/api         Fastify + Knex API (routes, database, migrations)   :4000
apps/booking     Customer booking app (Vite + React + Tailwind)       :3000
apps/dashboard   Business dashboard (Vite + React + Ant Design)       :5173
packages/shared  Zod schemas + types used by the API and both apps
deploy/          Demo server: Docker Compose, Caddy (HTTPS), nightly demo reset
docs/            Plan, coding standards, feature flags, demo server guide
```

## Requirements

- Node.js 22+ (npm comes with it)
- Docker Desktop, for the local Postgres. Or point `DATABASE_URL` at any Postgres 15+ you already have.

## First run

```bash
npm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
npm run db:up               # start Postgres in Docker
npm run db:migrate
npm run db:seed             # demo business at /b/demo
npm run dev                 # api + booking + dashboard together
```

- API health: http://localhost:4000/health
- Booking app: http://localhost:3000/b/demo (Urdu: http://localhost:3000/b/demo?lang=ur)
- Dashboard: http://localhost:5173

## After pulling new code

```bash
npm install                 # if package.json changed
npm run db:up               # Docker Desktop must be running; Postgres stops when it does
npm run db:migrate          # apply new migrations: the API logs an error at startup if any are missing
npm run dev
npm run smoke               # in a second terminal: walks every API route on the running API
```

A `500` on every request with `ECONNREFUSED` in the API's log means Postgres isn't running (`npm run db:up`). A `500` on some routes after a pull usually means a migration is missing (`npm run db:migrate`).

## Commands

| Command                                                 | What it does                                                                                    |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `npm run dev`                                           | Run the API and both apps                                                                       |
| `npm run dev -w @appt/api`                              | Run just one of them                                                                            |
| `npm test`                                              | Tests                                                                                           |
| `npm run typecheck` / `npm run lint` / `npm run format` | Code checks and formatting                                                                      |
| `npm run db:make -- add_businesses`                     | Create a new migration (it's registered automatically)                                          |
| `npm run db:migrate` / `npm run db:rollback`            | Apply / undo migrations                                                                         |
| `npm run db:seed`                                       | Reset the `demo` business with services, opening hours, an owner login and bookings             |
| `npm run admin -- create-business …`                    | Onboard a client: business + owner login with a temporary password (see docs/PLAN_DASHBOARD.md) |
| `npm run features -- list demo`                         | Show a business's features; switch with `off`, `on`, `reset` (see docs/FEATURE_FLAGS.md)        |
| `npm run db:status`                                     | Show applied and pending migrations                                                             |
| `npm run smoke -- <api url>`                            | Walk every API route on a running API (localhost:4000 unless given), on the demo business       |
| `npm install <pkg> -w @appt/api`                        | Add a package to one app                                                                        |

## Documentation

- [docs/PLAN.md](docs/PLAN.md): architecture, data model, API, shared core phases and the recommended order
- [docs/PLAN_DASHBOARD.md](docs/PLAN_DASHBOARD.md): dashboard + API track (business owner side)
- [docs/PLAN_BOOKING.md](docs/PLAN_BOOKING.md): booking + API track (customer side and messaging)
- [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md): **the coding standards for this repo.** Read it before writing code; follow it for every change.
- [docs/FEATURE_FLAGS.md](docs/FEATURE_FLAGS.md): how features are switched on and off per client
- [docs/DEPLOY_DEMO.md](docs/DEPLOY_DEMO.md): a live demo server for the marketing team (one VM, HTTPS, demo data reset nightly)

The essentials:

- Prettier formats, ESLint enforces the rules it can check. Run `npm run format:check && npm run lint && npm run typecheck && npm test` before pushing; CI runs the same.
- React components and helpers are `function` declarations, not arrow-function constants.
- Frontend object shapes use `interface`; API and shared code use `type`.
- API code lives in `apps/api/src/modules/<feature>/`; routes stay thin, business rules go in services.
- Expected API failures throw `AppError`; every error response is `{ "error": { "code", "message" } }`.
- Database columns are `snake_case` (write them that way in migrations), TypeScript is `camelCase`.
- Client differences go through feature flags, never `if (client === ...)`. The API is the authority.
