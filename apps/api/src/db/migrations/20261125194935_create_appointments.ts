import type { Knex } from 'knex';

/**
 * Customers, appointments, appointment history and reminders.
 *
 * An appointment starts as a `held` slot (customer still filling in details),
 * then becomes `confirmed`. The `no_overlap` constraint makes Postgres itself
 * refuse two held/confirmed appointments that overlap for the same business,
 * so double-booking is impossible even under concurrent requests.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('customers', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('business_id').notNullable().references('id').inTable('businesses').onDelete('CASCADE');
    t.text('name').notNullable();
    // International format: +923001234567
    t.text('phone').notNullable();
    t.timestamps(true, true);
    t.unique(['business_id', 'phone']);
  });

  await knex.schema.createTable('appointments', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('business_id').notNullable().references('id').inTable('businesses').onDelete('CASCADE');
    // NO ACTION (the default), not RESTRICT: deleting a business cascades through both tables.
    t.uuid('service_id').notNullable().references('id').inTable('services');
    t.uuid('customer_id').references('id').inTable('customers');
    // For multiple staff later (staff.multiple feature); no staff table yet.
    t.uuid('staff_id');
    t.specificType('during', 'tstzrange').notNullable();
    t.text('status').notNullable();
    t.timestamp('hold_expires_at', { useTz: true });
    // Set when confirmed: the reference customers see, and a hash of the manage-link token.
    t.text('ref_code').unique();
    t.text('manage_token_hash');
    // Price at the time of booking, so later price changes don't rewrite history.
    t.integer('price_minor').notNullable();
    t.specificType('currency', 'char(3)').notNullable();
    t.specificType('reminder_channels', 'text[]').notNullable().defaultTo('{}');
    t.text('notes');
    t.text('cancel_reason');
    t.timestamp('confirmed_at', { useTz: true });
    t.timestamp('cancelled_at', { useTz: true });
    t.timestamps(true, true);
    t.index(['business_id', 'status']);
  });
  await knex.raw(`
    ALTER TABLE appointments
      ADD CONSTRAINT appointments_status_check
        CHECK (status IN ('held', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired')),
      ADD CONSTRAINT appointments_held_has_expiry
        CHECK (status <> 'held' OR hold_expires_at IS NOT NULL),
      ADD CONSTRAINT appointments_booked_has_customer
        CHECK (status IN ('held', 'expired') OR (customer_id IS NOT NULL AND ref_code IS NOT NULL)),
      ADD CONSTRAINT appointments_during_valid
        CHECK (NOT isempty(during) AND lower_inc(during) AND NOT upper_inc(during)),
      ADD CONSTRAINT appointments_reminder_channels_check
        CHECK (reminder_channels <@ ARRAY['whatsapp', 'sms', 'voice']::text[]),
      ADD CONSTRAINT appointments_no_overlap EXCLUDE USING gist (
        business_id WITH =,
        during WITH &&
      ) WHERE (status IN ('held', 'confirmed'))
  `);
  await knex.raw(
    'CREATE INDEX appointments_business_during ON appointments USING gist (business_id, during)',
  );
  await knex.raw(
    "CREATE INDEX appointments_held_expiry ON appointments (hold_expires_at) WHERE status = 'held'",
  );

  await knex.schema.createTable('appointment_events', (t) => {
    t.bigIncrements('id');
    t.uuid('appointment_id')
      .notNullable()
      .references('id')
      .inTable('appointments')
      .onDelete('CASCADE');
    t.uuid('business_id').notNullable().references('id').inTable('businesses').onDelete('CASCADE');
    t.text('type').notNullable();
    t.text('actor').notNullable();
    t.uuid('actor_user_id').references('id').inTable('users').onDelete('SET NULL');
    t.jsonb('data');
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['appointment_id', 'created_at']);
  });
  await knex.raw(`
    ALTER TABLE appointment_events
      ADD CONSTRAINT appointment_events_actor_check CHECK (actor IN ('customer', 'owner', 'system'))
  `);

  await knex.schema.createTable('reminders', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('appointment_id')
      .notNullable()
      .references('id')
      .inTable('appointments')
      .onDelete('CASCADE');
    t.uuid('business_id').notNullable().references('id').inTable('businesses').onDelete('CASCADE');
    t.text('channel').notNullable();
    t.timestamp('send_at', { useTz: true }).notNullable();
    t.text('status').notNullable().defaultTo('scheduled');
    t.integer('attempts').notNullable().defaultTo(0);
    t.text('last_error');
    t.text('provider_message_id');
    t.timestamp('sent_at', { useTz: true });
    t.timestamps(true, true);
    t.unique(['appointment_id', 'channel']);
  });
  await knex.raw(`
    ALTER TABLE reminders
      ADD CONSTRAINT reminders_channel_check CHECK (channel IN ('whatsapp', 'sms', 'voice')),
      ADD CONSTRAINT reminders_status_check
        CHECK (status IN ('scheduled', 'sent', 'delivered', 'answered', 'failed', 'skipped', 'cancelled'))
  `);
  await knex.raw("CREATE INDEX reminders_due ON reminders (send_at) WHERE status = 'scheduled'");
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('reminders');
  await knex.schema.dropTable('appointment_events');
  await knex.schema.dropTable('appointments');
  await knex.schema.dropTable('customers');
}
