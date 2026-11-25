/**
 * Row types for every table, in camelCase (see createDb's identifier mapping).
 * Registering them on Knex's `Tables` interface makes `db('table')` fully typed.
 * Add a row type here in the same PR as its migration.
 */

// Tables are added from Phase 1 onwards (businesses, services, appointments, ...).
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface AppTables {}

declare module 'knex/types/tables' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Tables extends AppTables {}
}
