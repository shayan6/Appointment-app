/**
 * Row types for each table (camelCase). Registering them on Knex's `Tables`
 * interface makes `db('table')` typed. Add a row type with each new migration.
 */

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface AppTables {}

declare module 'knex/types/tables' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Tables extends AppTables {}
}
