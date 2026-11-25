import knexFactory, { type Knex } from 'knex';
import { migrationSource } from './migrations/index.js';

export type { Knex };
export { migrationSource };
export * from './tables.js';

export interface CreateDbOptions {
  connectionString: string;
  pool?: { min?: number; max?: number };
}

/**
 * Creates a Knex instance. Columns are snake_case in Postgres and camelCase in
 * TypeScript — conversion happens here, so repositories never think about it.
 */
export function createDb({ connectionString, pool }: CreateDbOptions): Knex {
  return knexFactory({
    client: 'pg',
    connection: connectionString,
    pool: { min: pool?.min ?? 0, max: pool?.max ?? 10 },
    migrations: { migrationSource, tableName: 'knex_migrations' },
    wrapIdentifier: (value, origImpl) => origImpl(value === '*' ? value : toSnake(value)),
    postProcessResponse: (result) => camelizeResult(result),
  });
}

/** Postgres error code for an EXCLUDE constraint violation (used for double-booking). */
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
  if (row === null || typeof row !== 'object' || Array.isArray(row) || row instanceof Date) return row;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row as Record<string, unknown>)) out[toCamel(k)] = v;
  return out;
}

function camelizeResult(result: unknown): unknown {
  // knex.raw() on pg returns the driver result object; leave it alone.
  if (result && typeof result === 'object' && 'command' in result && 'rows' in result) return result;
  return Array.isArray(result) ? result.map(camelizeRow) : camelizeRow(result);
}
