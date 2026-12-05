import type { Knex } from 'knex';

import * as m20261124000000_extensions from './20261124000000_extensions.js';
import * as m20261125194628_create_businesses_and_services from './20261125194628_create_businesses_and_services.js';
import * as m20261125194932_create_users_and_sessions from './20261125194932_create_users_and_sessions.js';
import * as m20261125194934_create_opening_hours_and_time_off from './20261125194934_create_opening_hours_and_time_off.js';
import * as m20261125194935_create_appointments from './20261125194935_create_appointments.js';
import * as m20261126162949_create_feature_flags from './20261126162949_create_feature_flags.js';
import * as m20261201090000_create_messages from './20261201090000_create_messages.js';
import * as m20261203090000_add_reminder_settings from './20261203090000_add_reminder_settings.js';
import * as m20261205090000_add_owner_reminder_channels from './20261205090000_add_owner_reminder_channels.js';
// @imports-end (do not remove: used by src/db/make-migration.ts)

/**
 * Migrations are registered explicitly instead of read from a directory.
 * This works the same under tsx, in bundled builds and in tests, with ESM.
 * `npm run db:make -- <name>` creates the file and adds it here for you.
 */
const migrations: Record<string, Knex.Migration> = {
  '20261124000000_extensions': m20261124000000_extensions,
  '20261125194628_create_businesses_and_services': m20261125194628_create_businesses_and_services,
  '20261125194932_create_users_and_sessions': m20261125194932_create_users_and_sessions,
  '20261125194934_create_opening_hours_and_time_off':
    m20261125194934_create_opening_hours_and_time_off,
  '20261125194935_create_appointments': m20261125194935_create_appointments,
  '20261126162949_create_feature_flags': m20261126162949_create_feature_flags,
  '20261201090000_create_messages': m20261201090000_create_messages,
  '20261203090000_add_reminder_settings': m20261203090000_add_reminder_settings,
  '20261205090000_add_owner_reminder_channels': m20261205090000_add_owner_reminder_channels,
  // @migrations-end (do not remove: used by src/db/make-migration.ts)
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
