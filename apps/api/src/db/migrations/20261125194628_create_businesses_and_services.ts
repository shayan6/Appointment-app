import type { Knex } from 'knex';

/**
 * Businesses are the tenants (one per client). Services are what customers book.
 * Money is stored in minor units (paisa): 150000 = Rs 1,500.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('businesses', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.text('slug').notNullable().unique();
    t.text('name').notNullable();
    t.text('logo_url');
    t.text('address');
    t.text('phone');
    t.text('timezone').notNullable().defaultTo('Asia/Karachi');
    t.timestamps(true, true);
  });
  // Lowercase letters, digits and single hyphens: "city-clinic", "salon2".
  await knex.raw(
    "ALTER TABLE businesses ADD CONSTRAINT businesses_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')",
  );

  await knex.schema.createTable('services', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('business_id').notNullable().references('id').inTable('businesses').onDelete('CASCADE');
    t.text('name').notNullable();
    t.text('description');
    t.integer('duration_minutes').notNullable();
    t.integer('price_minor').notNullable();
    t.specificType('currency', 'char(3)').notNullable().defaultTo('PKR');
    t.boolean('is_active').notNullable().defaultTo(true);
    t.integer('sort_order').notNullable().defaultTo(0);
    t.timestamps(true, true);
    t.index(['business_id', 'is_active', 'sort_order']);
  });
  await knex.raw(`
    ALTER TABLE services
      ADD CONSTRAINT services_duration_check
        CHECK (duration_minutes > 0 AND duration_minutes <= 720 AND duration_minutes % 5 = 0),
      ADD CONSTRAINT services_price_check CHECK (price_minor >= 0)
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('services');
  await knex.schema.dropTable('businesses');
}
