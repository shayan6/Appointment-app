import type { Knex } from 'knex';

/**
 * Feature flags: switch individual features on or off per business (client).
 * Design: docs/FEATURE_FLAGS.md.
 *
 * Every client gets the whole system: all features are on by default. A row in
 * business_features switches one feature off (or back on) for one business.
 * Flags are plain booleans; they stay as set until someone changes them.
 *
 * Adding a feature later = a new migration inserting its row + the key in
 * packages/shared/src/features.ts. Keys are never renamed.
 */

const features = [
  { key: 'reminders.whatsapp', description: 'WhatsApp confirmations and reminders' },
  { key: 'reminders.sms', description: 'SMS confirmations and reminders' },
  { key: 'reminders.voice', description: 'Automated voice-call reminders' },
  { key: 'payments', description: 'Online payment at booking' },
  { key: 'staff.multiple', description: 'Several staff calendars per business' },
  { key: 'branding.custom', description: 'Own logo and colours on the booking page' },
];

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('features', (t) => {
    t.text('key').primary();
    t.text('description').notNullable();
    // What a business gets unless it has its own setting. On: clients get the whole system.
    t.boolean('default_enabled').notNullable().defaultTo(true);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw(
    "ALTER TABLE features ADD CONSTRAINT features_key_format CHECK (key ~ '^[a-z]+(\\.[a-z]+)*$')",
  );

  // A business's own on/off setting for a feature, replacing the default.
  await knex.schema.createTable('business_features', (t) => {
    t.uuid('business_id').notNullable().references('id').inTable('businesses').onDelete('CASCADE');
    t.text('feature_key').notNullable().references('key').inTable('features');
    t.boolean('enabled').notNullable();
    t.uuid('updated_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.primary(['business_id', 'feature_key']);
  });

  // Who switched what, for support questions. Kept if the business is deleted.
  await knex.schema.createTable('feature_audit_log', (t) => {
    t.bigIncrements('id');
    t.uuid('business_id').references('id').inTable('businesses').onDelete('SET NULL');
    t.text('feature_key').notNullable();
    // null = no own setting (the default applied)
    t.boolean('old_value');
    t.boolean('new_value');
    t.uuid('changed_by').references('id').inTable('users').onDelete('SET NULL');
    // How the change was made when it wasn't a logged-in user, e.g. "cli".
    t.text('changed_via').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['business_id', 'created_at']);
  });

  await knex('features').insert(features);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('feature_audit_log');
  await knex.schema.dropTable('business_features');
  await knex.schema.dropTable('features');
}
