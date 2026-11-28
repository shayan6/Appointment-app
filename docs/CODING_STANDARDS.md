# Coding standards

These rules apply to all new code and to any code you touch. Where a rule is enforced by ESLint or Prettier, it says so; everything else is checked in review.

The project is small on purpose: one Fastify API, one Postgres database, two React apps. Write code that fits that size. When in doubt, choose the simpler option.

## Contents

1. [General](#1-general)
2. [Naming](#2-naming)
3. [Files, imports and exports](#3-files-imports-and-exports)
4. [TypeScript](#4-typescript)
5. [Frontend (booking app and dashboard)](#5-frontend-booking-app-and-dashboard)
6. [Backend (API)](#6-backend-api)
7. [Database and migrations](#7-database-and-migrations)
8. [Shared package](#8-shared-package)
9. [Feature flags](#9-feature-flags)
10. [Testing](#10-testing)
11. [Git and pull requests](#11-git-and-pull-requests)

---

## 1. General

- **Readability first.** Code is read far more often than it's written. Prefer clear names and plain control flow over clever one-liners.
- **Simple over flexible.** Build for the requirement in front of you. Don't add options, layers or generic helpers "for later".
- **No duplication, but no premature abstraction.** Extract shared code the second time you need it and the two uses really are the same. Two similar-looking pieces of code that change for different reasons should stay separate.
- **One responsibility per function.** A function does one thing, and its name says what. If you need "and" to describe it, split it.
- **Size guidelines** (guides, not hard limits):
  - Functions: aim for under ~40 lines.
  - React components: aim for under ~150 lines. Beyond that, extract child components or a hook.
  - Files: aim for under ~300 lines. Beyond that, split by responsibility.
- **Early returns** over deep nesting. Handle the error or edge case first, then the main path.
- **Comments explain why, not what.** Don't comment what the code already says. Do comment business rules, workarounds and non-obvious decisions. Use `/** JSDoc */` on exported functions when the name alone isn't enough.
- **No dead code.** Delete unused code, commented-out code and unused dependencies. Git keeps the history.
- **No client-specific code.** Never write `if (business.slug === 'some-client')`. Client differences go through [feature flags](#9-feature-flags).
- **Formatting** is Prettier's job (`npm run format`): 2 spaces, single quotes, semicolons, trailing commas, 100-character lines. Don't hand-format or argue about style that Prettier decides. _(Enforced: Prettier, checked in CI.)_

## 2. Naming

| Thing                                 | Convention                             | Example                                     |
| ------------------------------------- | -------------------------------------- | ------------------------------------------- |
| Variables, functions                  | `camelCase`                            | `availableSlots`, `getBusinessBySlug()`     |
| Booleans                              | `is` / `has` / `can` / `should` prefix | `isLoading`, `hasReminder`, `canReschedule` |
| Event handlers (frontend)             | `handle` + event; props `on` + event   | `handleSubmit`, `onSubmit`                  |
| React components                      | `PascalCase`                           | `ServicePicker`                             |
| Hooks                                 | `use` prefix                           | `useAvailableSlots`                         |
| Types and interfaces                  | `PascalCase`, no `I` / `T` prefix      | `Appointment`, `ServiceCardProps`           |
| Lookup objects (`as const`)           | `PascalCase`                           | `ErrorCodes`                                |
| True constants                        | `UPPER_SNAKE_CASE`                     | `HOLD_DURATION_MINUTES`                     |
| Environment variables                 | `UPPER_SNAKE_CASE`                     | `DATABASE_URL`                              |
| Database tables and columns           | `snake_case`, tables plural            | `appointments.hold_expires_at`              |
| API URL paths                         | `kebab-case`, plural nouns             | `/time-off`, `/appointments/:id`            |
| JSON fields in API requests/responses | `camelCase`                            | `holdExpiresAt`                             |
| Error codes                           | `UPPER_SNAKE_CASE`                     | `SLOT_TAKEN`                                |
| Feature flag keys                     | lower case, dot-separated by area      | `payments`, `reminders.voice`               |

Name things after what they mean in the business, using the same words as the product: _service_, _slot_, _hold_, _appointment_, _reminder_, _business_. Avoid vague names like `data`, `info`, `item`, `handleStuff`, `utils.ts`.

## 3. Files, imports and exports

### File names

- React components: `PascalCase.tsx`, one exported component per file, named after the file (`ServicePicker.tsx` exports `ServicePicker`). Small private helper components used only in that file may live in the same file.
- Hooks: `useSomething.ts`.
- Everything else: `kebab-case.ts` (`api-client.ts`, `make-migration.ts`).
- Backend feature files: `<feature>.<role>.ts` (`appointments.routes.ts`, `appointments.service.ts`).
- Components: each in its own folder, `components/<page>/<name>/<Page><Name>.tsx`, the folder named after the component without its prefix (`components/booking/day-strip/BookingDayStrip.tsx` exports `BookingDayStrip`; `components/ui/button/UiButton.tsx`). See [Folder structure](#folder-structure).
- Tests: in a `test/` folder beside `src/`, never inside `src/`. A test mirrors the path and name of what it tests: `src/utils/format.ts` → `test/utils/format.test.ts`. In the API, `test/unit/` mirrors `src/` and `test/integration/` holds the tests that run against a real Postgres.

### Exports

- **Named exports only.** No `export default`, except where a tool requires it (`vite.config.ts`, `tsup.config.ts`, `eslint.config.js`).
- **No barrel files (`index.ts` re-exporting a folder) inside apps.** Import from the file that defines the thing. The one barrel is `packages/shared/src/index.ts`, because it's the package's public entry point.
- Export only what other files use. Keep the rest private to the file.

### Imports

- Order, separated by a blank line when there are several groups:
  1. Node built-ins (`node:fs`, `node:url`)
  2. External packages (`fastify`, `react`)
  3. Workspace packages (`@appt/shared`)
  4. Relative imports (`./`, `../`)
- Use `import type` for type-only imports. _(Enforced: `@typescript-eslint/consistent-type-imports`.)_
- **API** relative imports include the `.js` extension (`./db/knex.js`), as Node's ES modules require. **Frontends and `packages/shared`** use extensionless imports (`./services/api-client`); Vite resolves them.
- No deep relative chains like `../../../`. If you need one, the file is probably in the wrong place.

## 4. TypeScript

- `strict` mode is on, including `noUncheckedIndexedAccess`. Don't turn checks off to make an error go away.
- **No `any`.** Use `unknown` and narrow it, or write the proper type. _(Enforced: `@typescript-eslint/no-explicit-any`.)_
- Avoid `as` casts. Cast only at a trust boundary you've validated (and prefer validating with Zod instead). Tests may cast to build fakes.
- Avoid the non-null assertion `!`, except for things that are guaranteed to exist (such as `document.getElementById('root')` in `main.tsx`).
- Let TypeScript infer local variable types. Annotate function parameters, exported functions' return types when it helps the reader, and anything crossing a module boundary.
- Prefer string literal unions over `enum`: `type Status = 'held' | 'confirmed'`, or an `as const` object when the values are needed at runtime.
- **`interface` vs `type`** depends on where the code lives:
  - **Frontend** (`apps/booking`, `apps/dashboard`): use `interface` for object shapes such as props, component state and API results the app defines. Use `type` only for things an interface can't express (unions, mapped types). _(Enforced: `@typescript-eslint/consistent-type-definitions: interface`.)_
  - **Backend** (`apps/api`) and **shared** (`packages/shared`): use `type` for all data structures. _(Enforced: `@typescript-eslint/consistent-type-definitions: type`.)_ The only exception is TypeScript module augmentation, such as adding `db` to `FastifyInstance`, which must use `interface`. Mark it with an `eslint-disable-next-line` comment explaining why.
  - Types inferred from Zod schemas (`z.infer<typeof schema>`) are always `type`, in any app.

## 5. Frontend (booking app and dashboard)

Stack: React 19 and Vite in both apps. The **booking app** is styled with Tailwind CSS 4; the **dashboard** uses **Ant Design 6** (see [Ant Design (dashboard)](#ant-design-dashboard)). Everything else in this section applies to both apps.

### Components

- **Declare components with `function`, not arrow functions.** _(Enforced: `func-style: declaration`.)_

  ```tsx
  // ✅
  export function ServiceCard({ service, onSelect }: ServiceCardProps) { ... }

  // ❌
  export const ServiceCard = ({ service, onSelect }: ServiceCardProps) => { ... };
  ```

  The same goes for helpers and event handlers declared inside a component: `function handleSubmit() {}`. Inline callbacks passed straight to JSX or array methods may stay arrows: `onClick={() => onSelect(service.id)}`, `services.map((s) => ...)`.

- **Props:** define an `interface` named `<Component>Props` directly above the component, and destructure the props in the signature.
- **Order inside a component:**
  1. Props destructuring (in the signature)
  2. Plain variables and derived values (`const isFull = slots.length === 0`)
  3. Function declarations (`function handleSelect() {}`)
  4. State and context hooks (`useState`, `useContext`, custom hooks)
  5. Effects (`useEffect`)
  6. Early returns (loading, error, empty states)
  7. The JSX `return`

  Values that depend on state naturally come after the `useState` that creates them. The rule is that plain declarations don't get scattered between effects.

  ```tsx
  export function SlotPicker({ businessSlug, serviceId, onPick }: SlotPickerProps) {
    const today = startOfToday();

    function handlePick(slot: Slot) {
      onPick(slot);
    }

    function handleDayChange(day: Date) {
      setDate(day);
    }

    const [date, setDate] = useState(today);
    const { slots, isLoading, error } = useAvailableSlots(businessSlug, serviceId, date);

    useEffect(() => {
      document.title = `Book · ${formatDay(date)}`;
    }, [date]);

    if (error) return <ErrorMessage error={error} />;
    if (isLoading) return <Spinner />;

    return <SlotGrid slots={slots} day={date} onDayChange={handleDayChange} onPick={handlePick} />;
  }
  ```

- **Derive, don't sync.** If a value can be computed from props or state, compute it during render. Don't copy it into another `useState` and keep it updated with `useEffect`.
- **`useEffect` is for synchronising with things outside React** (fetching, timers, subscriptions, the document title). Not for reacting to user events: handle those in the event handler.
- **`useMemo` and `useCallback`: don't use them by default.** Add them only when there's a measured performance problem or a genuinely expensive computation (for example, computing a 7-day slot grid from hundreds of bookings). Leave a short comment saying why.
- **Keep state as local as possible.** Lift it up only when two components need it. Use context only for app-wide values (logged-in user, feature flags, language), not as a general store.
- **Lists** need a stable `key` from the data (`appointment.id`), never the array index.
- **Conditional rendering:** use `&&` for one branch and a ternary for two. For more, return early or extract a component. Never put a nested ternary in JSX.
- **Styling, booking app:** Tailwind utility classes in the JSX. No inline `style={{}}` except for values computed at runtime. If a class list repeats across components, extract a component, not a CSS class.
- **Styling, dashboard:** Ant Design components, plus styled-components for our own styles; colours from `colors.ts`; no Tailwind and no inline styles. See below.
- **Accessibility:** use real elements (`<button>`, `<a>`, `<label>`), give inputs labels, and make every action keyboard-reachable.
- **Text (booking app):** every user-facing string goes in `src/i18n/messages.ts`, in English and Urdu, and is shown with `t('key')` from `useI18n()`. Never hard-code text in components. Text the business entered (names, descriptions) is shown as entered, wrapped in `<bdi>` so it keeps its own direction on the other language's page. The same goes for times and other Latin text: `<bdi>` around an element's text, or `isolate()` from `utils/format.ts` when the text goes inside a translated sentence. Format dates, times and prices with the helpers in `utils/format.ts` (built on `Intl`), always in the business's time zone. Use logical Tailwind classes (`ms-`, `me-`, `ps-`, `pe-`, `text-start`) instead of `ml-`, `mr-`, `text-left`, so layouts mirror correctly in Urdu.

### Ant Design (dashboard)

The dashboard uses Ant Design 6 (`antd`, `@ant-design/icons`). The booking app doesn't use it.

- **Use the component before writing your own.** Forms, tables, pickers, modals, drawers, tags and layout all exist in antd. Build a custom component only when antd has nothing close, and then compose it from antd parts.
- **Theme in one place.** `theme.ts` sets antd's design tokens (brand colour, radius, fonts), built from `colors.ts`. If an antd component needs a different look, change a token or a component token there first (e.g. `Menu: { activeBarBorderWidth: 0 }`); style it with styled-components only when antd has no token or prop for it.
- **Feedback through `App.useApp()`.** Use `const { message, modal, notification } = App.useApp()` inside components. Not the static `message.success()` / `Modal.confirm()`, which don't follow the theme or context.
- **Forms:** `Form` with `Form.Item` `name` and `rules` for the user-friendly checks (required, length, format). The API still validates everything with Zod and is the authority; show its errors on the right field with `form.setFields`. Use `Form.useForm()` when the form is driven from code.
- **Layout:** `Layout`, `Flex`, `Space`, `Row` / `Col` and `Card` for structure. No layout CSS of our own unless antd can't do it.
- **Tables:** define `columns` with an explicit `key` (or `dataIndex`) per column, and set `rowKey` to the record's `id`. Keep column definitions outside the component when they don't depend on its state.
- **Dates and times:** antd's pickers work with `dayjs` values. Convert to and from the API's ISO strings at the API-client boundary or the form's submit handler, in the business's time zone, never deep inside components.
- **Icons:** import each icon by name from `@ant-design/icons` (`import { CalendarOutlined } from '@ant-design/icons'`).
- **Imports:** named imports from `antd` (`import { Button, Table } from 'antd'`); no deep imports from `antd/es/...`.
- The general React rules above still apply: function components, props `interface`s, no unnecessary `useMemo`/`useCallback`.

### Styles and colours (dashboard)

- **No inline styles.** No `style={…}`, and no antd `styles={…}` either. ESLint rejects both in the dashboard.
- **One `Wrapper` per component**, in a file next to it: `ui/app-shell/UiAppShell.tsx` → `ui/app-shell/UiAppShell.styles.ts`, which exports only `Wrapper` (a named export, not `export default`).
  - `Wrapper` is the component's root element itself, e.g. `styled(Card)` or `styled(Layout)`, so there's no extra `div`.
  - Styles for everything inside go in `Wrapper`, nested by class name (`.service-name`) or element (`p`, `ul`). Children get a `className`, not their own styled component.
  - Class names are kebab-case and specific to the component (`.app-header`, `.day-row`).
- **Colours only from `colors.ts`**: `color.white`, `color.gray200`, `color.teal700`.
  - Each colour family has shades from 100 (light) to 900 (dark): `teal` (brand), `green` (success), `red` (errors), `amber` (warnings), `gray` (text, borders, backgrounds).
  - No colour codes anywhere else; ESLint rejects `#…` and `rgb(…)` outside `colors.ts`.
  - Need a new colour? Add it to `colors.ts`, with its shades.
- **Sizes from antd's tokens**, through the theme: `${({ theme }) => theme.marginLG}px` (24), `theme.padding` (16), `theme.fontSizeSM`, `theme.controlHeight`. `UiStyledThemeProvider` passes antd's tokens to styled-components, typed in `styled.d.ts`.
- **Overriding antd:** a nested class (`.app-brand { margin: 0; }`) already outranks antd's own styles. Target antd's class names (`.ant-card-body`) only when no prop or token does the job, and say why in a comment.
- **A form as the root:** keep its value type with `styled(Form<BusinessFormValues>)`, so `onFinish` still receives typed values.

```ts
// components/home/booking-link/HomeBookingLink.styles.ts
import { Card } from 'antd';
import styled from 'styled-components';
import { color } from '../../colors';

export const Wrapper = styled(Card)`
  .link-details {
    flex: 1;
    min-width: 0;
  }

  .link-text {
    font-size: ${({ theme }) => theme.fontSizeLG}px;
  }

  p {
    color: ${color.gray500};
  }
`;
```

```tsx
// components/home/booking-link/HomeBookingLink.tsx
<Wrapper title="Your booking link">
  <Space className="link-details" orientation="vertical">
    <Typography.Text className="link-text" code>
      {link}
    </Typography.Text>
  </Space>
</Wrapper>
```

### Folder structure

Both apps use this layout. The examples are from the booking app; the dashboard's pages (`LoginPage`, `SchedulePage`, …) get their own folders the same way (`components/schedule/day-table/ScheduleDayTable.tsx`).

```
src/
  main.tsx              entry: renders <App />
  App.tsx               routes and app-wide providers
  pages/                one folder per page, named like its components/ folder
    booking/BookingPage.tsx
    home/HomePage.tsx
    days-off/DaysOffPage.tsx, DaysOffPage.styles.ts   the page and its Wrapper (dashboard)
  components/
    ui/                 shared components, used on more than one page, each named Ui…
      button/UiButton.tsx
      app-shell/UiAppShell.tsx, UiAppShell.styles.ts   a component and its Wrapper (dashboard)
    booking/            components of BookingPage, each named Booking…
      day-strip/BookingDayStrip.tsx
      summary/BookingSummary.tsx
  hooks/                hooks: useBookingPage.ts, useSlots.ts
  services/             every API call, and nothing else
    api-client.ts         the base request function: URL, cookies, error handling, Zod parsing
    <resource>.service.ts one file per API area: booking.service.ts, health.service.ts
  utils/                small framework-free helpers: format.ts, ics.ts, contact-details.ts
  i18n/                 translations and the language provider (booking app only)
  auth/                 who is logged in: AuthProvider, useAuth (dashboard only)
  colors.ts             every colour, in shades 100–900 (dashboard only)
  theme.ts              Ant Design theme tokens, built from colors.ts (dashboard only)
  styled.d.ts           types the styled-components theme as antd's tokens (dashboard only)
test/                   mirrors src/: utils/format.test.ts, components/booking/day-strip/BookingDayStrip.test.tsx
  render.tsx            renders a component in English or Urdu for a test
  components/booking/fixtures.ts   test data shared by the booking page's component tests
```

- **Pages** (`pages/<page>/<Name>Page.tsx`) hold the page's state and connect its components. Keep markup in the components. Each page has its own folder, with the same kebab-case name as its `components/` folder (`DaysOffPage` → `pages/days-off/` and `components/days-off/`); the page's `.styles.ts`, if it has one, sits next to it.
- **A page's components** go in `components/<page>/`: the page's name without "Page", in kebab-case (`BookingPage` → `booking/`, a later `ManageBookingPage` → `manage-booking/`). Each component's file and name start with the page's name (`BookingDayStrip`, `ManageBookingCancelDialog`).
- **Every component has its own folder** inside its group, named after the component without its prefix, in kebab-case: `BookingDayStrip` → `booking/day-strip/`, `ServicesFormDrawer` → `services/form-drawer/`, `UiAppShell` → `ui/app-shell/`. The folder holds only the component and, in the dashboard, its `.styles.ts`. Its test goes in the same folder under `test/`.
- **Shared components** (used on more than one page, or by the app's frame) go in `components/ui/`, and their file and name start with `Ui`: `UiButton`, `UiPageHeader`, `UiAppShell`. Their props types follow: `UiButtonProps`.
- **API calls live in `services/`, never in components or pages.** A page's hook (e.g. `useBookingPage`) calls a function from `services/` and turns it into loading / ready / error state for the page.
- **Helpers live in `utils/`**: pure functions with no React and no API calls (formatting, parsing, validation). Each has a test in `test/utils/`.

### Data fetching and API calls

- All requests go through `src/services/`: endpoint functions in `<resource>.service.ts`, built on the base request in `api-client.ts`. Components and hooks never call `fetch` directly.
- Validate responses with the Zod schemas from `@appt/shared` at the API-client boundary, so components work with trusted, typed data.
- Every request shows loading and error states. Show the user a plain message; log technical details to the console.
- Remember that hiding a button doesn't secure anything. The API decides what's allowed (see [Feature flags](#9-feature-flags)).

## 6. Backend (API)

Stack: Node.js 22, Fastify 5, Knex, Postgres, Zod.

### Folder structure

```
apps/api/src/
  index.ts                    starts the server (the only file that calls listen())
  app.ts                      builds the Fastify app: plugins, error handler, modules
  env.ts                      validated environment variables
  db/                         knex.ts, migrations/, migration scripts
  utils/                      small framework-free helpers: errors.ts, time.ts, phone.ts, passwords.ts
  modules/<feature>/          one folder per feature
    <feature>.routes.ts       HTTP: parse and validate input, call the service, shape the response
    <feature>.service.ts      business rules; no HTTP objects (request/reply) in here
    <feature>.repository.ts   Knex queries (add when queries are more than a line or two)
    <feature>.schemas.ts      Zod schemas used only by this feature (shared ones go in @appt/shared)

apps/api/test/
  unit/                       mirrors src/; no database: utils/time.test.ts, modules/slots/slot-engine.test.ts
  integration/                routes and services against a real Postgres: public-booking.test.ts
    helpers.ts                creates test businesses and removes only the ones a file created
```

Modules are created as features need them. A module with only `routes.ts` is fine; add the service or repository file when there's logic or queries worth separating.

### Layers

- **Routes are thin.** They validate input with Zod, pull the tenant and user from the request, call a service function and return the result. No SQL and no business rules in routes.
- **Services hold the business rules** (slot calculation, booking, rescheduling). They receive plain values (`businessId`, `input`) and the `db` (or a transaction), never `request` or `reply`. That keeps them easy to test.
- **Repositories hold queries.** Name them after what they return: `findAppointmentsForDay`, `insertHold`.
- Pass a Knex transaction (`trx`) through functions that write several rows, so they either all succeed or all fail.
- Register routes as Fastify plugins written with `function`:

  ```ts
  export async function appointmentRoutes(app: FastifyInstance) {
    app.get('/appointments', async (request) => { ... });
  }
  ```

### Validation

- Validate every external input (body, query, params, headers, webhooks) with Zod at the route, before it reaches a service.
- Validate environment variables once, at startup, in `env.ts`. Read config from `env`, never from `process.env` elsewhere.

### Error handling

- All errors leave the API in one shape: `{ "error": { "code": "SLOT_TAKEN", "message": "..." } }`. The central error handler in `app.ts` does this; routes don't build error responses themselves.
- Throw `AppError` (from `src/utils/errors.ts`) for expected failures, with an HTTP status and a code from `ErrorCodes` in `@appt/shared`:

  ```ts
  throw new AppError(409, ErrorCodes.SLOT_TAKEN, 'This time was just booked by someone else');
  ```

- Zod validation errors become `400 VALIDATION_ERROR` automatically.
- Unexpected errors become `500 INTERNAL_ERROR`. The real error is logged, and never sent to the client.
- Translate database errors where they happen. For example, catch the exclusion-constraint error (`23P01`) in the booking service and throw `SLOT_TAKEN`.
- Don't swallow errors. If you catch one, handle it meaningfully or rethrow it.

### HTTP conventions

| Situation                                         | Status                                   |
| ------------------------------------------------- | ---------------------------------------- |
| Read succeeded                                    | `200`                                    |
| Created                                           | `201`, return the created resource       |
| Success with no body                              | `204`                                    |
| Invalid input                                     | `400 VALIDATION_ERROR`                   |
| Not logged in                                     | `401 UNAUTHORIZED`                       |
| Logged in but not allowed, or feature not enabled | `403 FORBIDDEN` / `403 FEATURE_DISABLED` |
| Doesn't exist (or belongs to another business)    | `404 NOT_FOUND`                          |
| Conflict, e.g. slot taken                         | `409 SLOT_TAKEN`                         |

- **Every query that touches business data filters by `business_id`.** One business must never be able to read or change another's data. Take the `businessId` from the logged-in session or the booking link's slug, never from the request body.

### Logging

- Use the Fastify logger (`request.log` in routes, `app.log` elsewhere), not `console.log`.
- Log structured data: `request.log.info({ appointmentId }, 'appointment confirmed')`.
- Never log secrets, passwords, session tokens or full phone numbers.

## 7. Database and migrations

- **Every schema change is a migration.** Create one with `npm run db:make -- <snake_case_name>`. Never edit a migration that's already committed; add a new one.
- Migrations run on a plain connection (no camelCase mapping), so **write table and column names in `snake_case` inside migrations**. App code uses `camelCase`; `createDb()` converts.
- Every migration has a working `down` (CI runs migrate → rollback → migrate).
- Standard columns: `id` (`uuid`, default `gen_random_uuid()`), `created_at` and `updated_at` (`timestamptz`, default `now()`).
- Times are `timestamptz` and stored in UTC. Convert to the business's time zone only for display and for business rules like "10:00 the day before".
- Money is stored as integers in the smallest unit (paisa), never as floats.
- Enforce rules in the database where possible: `NOT NULL`, foreign keys, `CHECK` constraints, unique indexes, and the exclusion constraint against double-booking. Application checks are for friendly error messages; the database is the final guard.
- Index columns used in `WHERE` and `JOIN` clauses, starting with `business_id`.
- Use Knex's query builder with bound values. Never build SQL by concatenating strings. When `knex.raw` is needed, pass values as bindings (`?`).

## 8. Shared package

`packages/shared` holds what the API and both apps must agree on: Zod schemas for request and response bodies, inferred types, error codes and feature flag keys.

- It must stay browser-safe: no Node imports, no database code.
- Define the Zod schema, then infer the type from it: `export type Service = z.infer<typeof service>`. Don't write the same shape twice.
- Only put something here when at least two apps use it.

## 9. Feature flags

Different clients get different features (see [FEATURE_FLAGS.md](./FEATURE_FLAGS.md)). The rules for everyday code:

- Check features only through the feature service (backend: `app.features`, `requireFeature()`) or the `useFeature` hook / `<FeatureGate>` component from `@appt/shared/react` (frontend). Never compare client names, slugs or IDs.
- **The API is the authority.** Every route, service and background task belonging to a flagged feature checks the flag on the server. Hiding UI in the frontend is for user experience only.
- Use the typed keys from `@appt/shared` (`FeatureKeys`), never hand-typed strings.
- A missing or unknown flag counts as **disabled**.
- Code for a flagged feature lives in its own module, so turning it off is a single check at the module's entry points, not `if`s spread through other code.

## 10. Testing

- Test runner: Vitest (`npm test`). Tests live in each package's `test/` folder, outside `src/` (see [File names](#file-names)).
- **Test behaviour, not implementation.** For the API, call routes with `app.inject()` and check the status and body.
- Business rules (slot calculation, reminder timing, feature flag resolution) get thorough unit tests, including edge cases.
- Tests that need the database run against a real Postgres, not mocks, so constraints like the double-booking guard are actually tested.
- Name tests as sentences describing behaviour: `it('returns 409 when the slot was just taken')`.
- Every bug fix comes with a test that fails without the fix.

## 11. Git and pull requests

- Branch from `main`: `feature/<short-name>`, `fix/<short-name>`, `chore/<short-name>`.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `feat: add slot engine`, `fix: release expired holds`, `chore: update dependencies`. Use the imperative mood and keep the subject under ~72 characters.
- Keep pull requests focused on one change. Separate refactors from feature work.
- Before pushing, run: `npm run format:check && npm run lint && npm run typecheck && npm test`. CI runs the same checks and must be green before merging.
- Update `docs/PLAN.md` when a phase is completed or its scope changes, and this document when a convention changes.
