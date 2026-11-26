import type { Knex } from 'knex';

/**
 * Users log in to the dashboard. An owner belongs to one business; a
 * platform admin (you, the operator) belongs to none.
 * Sessions store only a hash of the session token, never the token itself.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('users', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('business_id').references('id').inTable('businesses').onDelete('CASCADE');
    t.text('email').notNullable();
    t.text('name').notNullable();
    t.text('password_hash').notNullable();
    t.text('role').notNullable().defaultTo('owner');
    t.timestamps(true, true);
  });
  await knex.raw(`
    ALTER TABLE users
      ADD CONSTRAINT users_role_check CHECK (role IN ('owner', 'platform_admin')),
      ADD CONSTRAINT users_owner_has_business CHECK (role = 'platform_admin' OR business_id IS NOT NULL),
      ADD CONSTRAINT users_email_lowercase CHECK (email = lower(email))
  `);
  await knex.raw('CREATE UNIQUE INDEX users_email_unique ON users (email)');

  await knex.schema.createTable('sessions', (t) => {
    t.text('token_hash').primary();
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('last_seen_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['user_id']);
    t.index(['expires_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('sessions');
  await knex.schema.dropTable('users');
}
