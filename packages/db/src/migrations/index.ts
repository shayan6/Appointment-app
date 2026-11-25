import type { Knex } from 'knex';

import * as m20261124000000_extensions from './20261124000000_extensions.js';
// @imports-end (do not remove: used by scripts/make-migration.ts)

/**
 * Migrations are registered explicitly instead of read from a directory.
 * This works the same under tsx, in bundled builds and in tests, with ESM.
 * `npm run db:make -- <name>` creates the file and adds it here for you.
 */
const migrations: Record<string, Knex.Migration> = {
  '20261124000000_extensions': m20261124000000_extensions,
  // @migrations-end (do not remove: used by scripts/make-migration.ts)
};

export const migrationSource: Knex.MigrationSource<string> = {
  getMigrations: async () => Object.keys(migrations).sort(),
  getMigrationName: (name) => name,
  getMigration: async (name) => {
    const migration = migrations[name];
    if (!migration) throw new Error(`Unknown migration: ${name}`);
    return migration;
  },
};
