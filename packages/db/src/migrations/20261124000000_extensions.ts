import type { Knex } from 'knex';

/**
 * btree_gist lets an EXCLUDE constraint combine `business_id WITH =` and
 * `during WITH &&` (tstzrange overlap) — the database-level guard against
 * double-booking added with the appointments table in Phase 1.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw('CREATE EXTENSION IF NOT EXISTS btree_gist');
  await knex.raw('CREATE EXTENSION IF NOT EXISTS citext');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP EXTENSION IF EXISTS citext');
  await knex.raw('DROP EXTENSION IF EXISTS btree_gist');
}
