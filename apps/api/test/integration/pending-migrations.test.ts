import knexFactory from 'knex';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/env.js';
import { migrationSource } from '../../src/db/migrations/index.js';
import { createMigrationDb } from '../../src/db/knex.js';
import {
  findPendingMigrations,
  warnAboutPendingMigrations,
} from '../../src/db/pending-migrations.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const NOT_APPLIED = '29991231000000_not_applied_yet';

/** The app's migrations plus one the database has never had. */
const withExtraMigration = knexFactory({
  client: 'pg',
  connection: env.DATABASE_URL,
  pool: { min: 0, max: 1 },
  migrations: {
    migrationSource: {
      getMigrations: async () => [...(await migrationSource.getMigrations([])), NOT_APPLIED],
      getMigrationName: (name: string) => name,
      getMigration: async (name: string) =>
        name === NOT_APPLIED
          ? { up: async () => {}, down: async () => {} }
          : migrationSource.getMigration(name),
    },
  },
});

afterAll(async () => {
  await withExtraMigration.destroy();
});

describe('pending migrations', () => {
  it('finds none when the database is up to date', async () => {
    const db = createMigrationDb(env.DATABASE_URL);
    try {
      expect(await findPendingMigrations(db)).toEqual([]);
    } finally {
      await db.destroy();
    }
  });

  it('names the ones the database hasn’t had', async () => {
    expect(await findPendingMigrations(withExtraMigration)).toEqual([NOT_APPLIED]);
  });

  it('says nothing at startup when the database is up to date', async () => {
    const db = createMigrationDb(env.DATABASE_URL);
    const error = vi.fn();
    try {
      expect(await warnAboutPendingMigrations(db, { error })).toEqual([]);
    } finally {
      await db.destroy();
    }
    expect(error).not.toHaveBeenCalled();
  });

  it('says at startup which migrations are missing and how to apply them', async () => {
    const error = vi.fn();
    await warnAboutPendingMigrations(withExtraMigration, { error });
    expect(error).toHaveBeenCalledOnce();
    const [details, message] = error.mock.calls[0] as [{ pending: string[] }, string];
    expect(details.pending).toEqual([NOT_APPLIED]);
    expect(message).toContain('missing 1 migration');
    expect(message).toContain('npm run db:migrate');
  });
});
