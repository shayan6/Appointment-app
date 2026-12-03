import type { Knex } from 'knex';

/**
 * Reminder settings per business (phase B5b): when reminders go out, and the
 * language for messages when the customer's own isn't known (dashboard bookings).
 * The dashboard screens to change them come in phase D4.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('businesses', (t) => {
    t.text('reminder_send_time').notNullable().defaultTo('day_before_18');
    t.text('message_language').notNullable().defaultTo('en');
  });
  await knex.raw(`
    ALTER TABLE businesses
      ADD CONSTRAINT businesses_reminder_send_time_check
        CHECK (reminder_send_time IN ('24_hours_before', 'day_before_10', 'day_before_18')),
      ADD CONSTRAINT businesses_message_language_check CHECK (message_language IN ('en', 'ur'))
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('businesses', (t) => {
    t.dropColumn('reminder_send_time');
    t.dropColumn('message_language');
  });
}
