import type { Knex } from 'knex';

/**
 * btree_gist lets an EXCLUDE constraint combine `business_id WITH =` and
 * `during WITH &&` (time-range overlap). That's how Postgres itself blocks
 * double-booking once the appointments table is added in phase C2.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw('CREATE EXTENSION IF NOT EXISTS btree_gist');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP EXTENSION IF EXISTS btree_gist');
}
