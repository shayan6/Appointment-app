# Appointment app

Online booking through a shared link, automatic reminders the day before (WhatsApp, SMS, voice call), and a dashboard for the business.

## Structure

```
apps/api         Fastify API: public booking routes, dashboard routes, webhooks     :4000
apps/worker      BullMQ worker: reminders, retries, hold expiry
apps/booking     Customer booking app (Next.js)                                     :3000
apps/dashboard   Business dashboard (Vite + React)                                  :5173
packages/db      Knex instance, migrations, table row types
packages/core    Pure domain logic (slot engine, booking rules, ref codes)
packages/contracts  Zod schemas shared by API and frontends
packages/config  Env loading + validation
```

## Requirements

- Node.js 22+ (`.nvmrc`)
- npm 10+ (comes with Node 22); this repo uses npm workspaces
- Docker (Docker Desktop on Windows/macOS) for Postgres 17 and Redis 7

## First run

```bash
npm install
cp .env.example .env
npm run db:up       # start Postgres + Redis
npm run db:migrate  # apply migrations
npm run dev         # api, worker, booking and dashboard together
```

- API health: http://localhost:4000/health
- Booking app: http://localhost:3000/b/demo
- Dashboard: http://localhost:5173 (shows API, database and Redis status)

## Common commands

| Command | What it does |
|---|---|
| `npm run dev` | Run every app in watch mode |
| `npm run dev -w @appt/api` | Run one app |
| `npm install zod -w @appt/api` | Add a dependency to one workspace |
| `npm test` | Unit and API tests |
| `npm run typecheck` / `npm run lint` / `npm run format` | Code quality |
| `npm run db:make -- add_businesses` | New migration (created and registered) |
| `npm run db:migrate` / `npm run db:rollback` | Apply / undo the last batch |
| `npm run db:status` | List applied and pending migrations |

## Conventions

- **Database:** `snake_case` columns, `camelCase` in TypeScript. `createDb()` converts both ways, so repositories never deal with it.
- **Migrations** are registered in `packages/db/src/migrations/index.ts` (`db:make` does this). Never edit a migration that has been merged; add a new one.
- **Row types** for each table go in `packages/db/src/tables.ts` together with its migration, so `db('table')` stays typed.
- **Double-booking** is prevented by a Postgres `EXCLUDE` constraint (needs `btree_gist`, enabled in the first migration). Catch `PG_EXCLUSION_VIOLATION` and return `SLOT_TAKEN` (409).
- **API errors** always use the `ApiError` shape from `@appt/contracts`.
- **Times** are stored as `timestamptz` (UTC) and converted with the business's time zone.
