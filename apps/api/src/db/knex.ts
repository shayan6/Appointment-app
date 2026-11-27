import knexFactory, { type Knex } from 'knex';
import { migrationSource } from './migrations/index.js';
import './tables.js';

export type { Knex };

/**
 * Columns are snake_case in Postgres and camelCase in TypeScript.
 * The conversion happens here, so queries never deal with it.
 */
export function createDb(connectionString: string): Knex {
  return knexFactory({
    client: 'pg',
    connection: connectionString,
    pool: { min: 0, max: 10 },
    // Fail fast (e.g. /health returns 503) instead of hanging when Postgres is unreachable.
    acquireConnectionTimeout: 5000,
    wrapIdentifier: (value, origImpl) => origImpl(value === '*' ? value : toSnake(value)),
    postProcessResponse: (result) => camelize(result),
  });
}

/**
 * Plain connection for running migrations. Knex's own bookkeeping queries
 * (knex_migrations, max_batch, is_locked) must not go through the camelCase mapping.
 */
export function createMigrationDb(connectionString: string): Knex {
  return knexFactory({
    client: 'pg',
    connection: connectionString,
    pool: { min: 0, max: 1 },
    migrations: { migrationSource },
  });
}

/** Postgres error codes the app handles. */
export const PG_EXCLUSION_VIOLATION = '23P01';
export const PG_UNIQUE_VIOLATION = '23505';

export function isPgError(err: unknown, code: string): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === code;
}

function toSnake(value: string): string {
  return value.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

function toCamel(value: string): string {
  return value.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

function camelizeRow(row: unknown): unknown {
  if (row === null || typeof row !== 'object' || Array.isArray(row) || row instanceof Date)
    return row;
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [toCamel(k), v]));
}

function camelize(result: unknown): unknown {
  // knex.raw() returns the pg driver's result object: leave it as is.
  if (result && typeof result === 'object' && 'command' in result && 'rows' in result)
    return result;
  return Array.isArray(result) ? result.map(camelizeRow) : camelizeRow(result);
}
