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
    migrations: { migrationSource },
    wrapIdentifier: (value, origImpl) => origImpl(value === '*' ? value : toSnake(value)),
    postProcessResponse: (result) => camelize(result),
  });
}

/** Postgres error code for an EXCLUDE constraint violation, i.e. a double-booking attempt. */
export const PG_EXCLUSION_VIOLATION = '23P01';

export function isPgError(err: unknown, code: string): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === code;
}

const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

function camelizeRow(row: unknown): unknown {
  if (row === null || typeof row !== 'object' || Array.isArray(row) || row instanceof Date) return row;
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [toCamel(k), v]));
}

function camelize(result: unknown): unknown {
  // knex.raw() returns the pg driver's result object: leave it as is.
  if (result && typeof result === 'object' && 'command' in result && 'rows' in result) return result;
  return Array.isArray(result) ? result.map(camelizeRow) : camelizeRow(result);
}
