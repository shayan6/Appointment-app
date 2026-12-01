import type { Knex } from 'knex';

/**
 * Messages to customers (phase B5a): confirmations and change notices, by
 * WhatsApp or SMS. Every message is written here first (an outbox) and sent by
 * a background task, so a slow or failing provider never holds up or undoes a
 * booking, and each message is sent once.
 *
 * Also stores the language the customer booked in, which their messages use.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('appointments', (t) => {
    t.text('language').notNullable().defaultTo('en');
  });
  await knex.raw(
    "ALTER TABLE appointments ADD CONSTRAINT appointments_language_check CHECK (language IN ('en', 'ur'))",
  );

  await knex.schema.createTable('messages', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('business_id').notNullable().references('id').inTable('businesses').onDelete('CASCADE');
    t.uuid('appointment_id')
      .notNullable()
      .references('id')
      .inTable('appointments')
      .onDelete('CASCADE');
    t.text('kind').notNullable();
    t.text('channel').notNullable();
    // +923001234567, copied from the customer when queued.
    t.text('to_phone').notNullable();
    t.text('language').notNullable();
    // The text as sent by SMS, and the values that fill the WhatsApp template.
    t.text('body').notNullable();
    t.jsonb('params').notNullable();
    t.text('status').notNullable().defaultTo('pending');
    t.integer('attempts').notNullable().defaultTo(0);
    t.timestamp('next_attempt_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.text('last_error');
    t.text('provider_message_id');
    t.timestamp('sent_at', { useTz: true });
    t.timestamps(true, true);
    t.index(['business_id', 'appointment_id']);
  });
  await knex.raw(`
    ALTER TABLE messages
      ADD CONSTRAINT messages_kind_check
        CHECK (kind IN ('booking_confirmed', 'booking_cancelled', 'booking_moved')),
      ADD CONSTRAINT messages_channel_check CHECK (channel IN ('whatsapp', 'sms')),
      ADD CONSTRAINT messages_language_check CHECK (language IN ('en', 'ur')),
      ADD CONSTRAINT messages_status_check CHECK (status IN ('pending', 'sent', 'failed'))
  `);
  await knex.raw(
    "CREATE INDEX messages_due ON messages (next_attempt_at) WHERE status = 'pending'",
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('messages');
  await knex.raw('ALTER TABLE appointments DROP CONSTRAINT appointments_language_check');
  await knex.schema.alterTable('appointments', (t) => {
    t.dropColumn('language');
  });
}
