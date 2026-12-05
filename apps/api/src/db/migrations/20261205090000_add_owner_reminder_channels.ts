import type { Knex } from 'knex';

/**
 * The reminder channels the owner offers customers (phase D4), within what the
 * platform's feature flags allow. Voice is off to start with: calls come in B6.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('businesses', (t) => {
    t.specificType('reminder_channels', 'text[]').notNullable().defaultTo('{whatsapp,sms}');
  });
  await knex.raw(`
    ALTER TABLE businesses ADD CONSTRAINT businesses_reminder_channels_check
      CHECK (reminder_channels <@ ARRAY['whatsapp', 'sms', 'voice']::text[])
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('businesses', (t) => {
    t.dropColumn('reminder_channels');
  });
}
