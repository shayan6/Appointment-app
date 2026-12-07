import type { FastifyBaseLogger } from 'fastify';
import type { Knex } from './knex.js';

/** Migrations in the code that the database hasn't had yet, by name. */
export async function findPendingMigrations(migrationDb: Knex): Promise<string[]> {
  const [, pending] = (await migrationDb.migrate.list()) as [unknown[], unknown[]];
  return pending.map((migration) =>
    typeof migration === 'string' ? migration : String((migration as { file?: unknown }).file),
  );
}

/**
 * Startup check: says plainly when the database is behind the code. Without it,
 * a missing migration shows up as a confusing 500 on whichever route first
 * reads the new column. The API still starts: the fix is one command.
 */
export async function warnAboutPendingMigrations(
  migrationDb: Knex,
  log: Pick<FastifyBaseLogger, 'error'>,
): Promise<string[]> {
  const pending = await findPendingMigrations(migrationDb);
  if (pending.length > 0) {
    log.error(
      { pending },
      `The database is missing ${pending.length} migration(s), so parts of the API will fail. ` +
        'Run: npm run db:migrate',
    );
  }
  return pending;
}
