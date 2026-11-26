import type { Knex } from 'knex';

/**
 * Opening hours are one or more intervals per weekday, in the business's
 * local time. A break is simply the gap between two intervals:
 *   Monday 09:00–13:00 and 14:00–18:00 = open Monday with a lunch break.
 * A weekday with no rows is closed.
 *
 * Time off (holidays, closures) is stored as exact instants (timestamptz).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('opening_hours', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('business_id').notNullable().references('id').inTable('businesses').onDelete('CASCADE');
    // ISO weekday: 1 = Monday ... 7 = Sunday
    t.smallint('weekday').notNullable();
    t.time('opens_at').notNullable();
    t.time('closes_at').notNullable();
    t.index(['business_id', 'weekday']);
  });
  await knex.raw(`
    ALTER TABLE opening_hours
      ADD CONSTRAINT opening_hours_weekday_check CHECK (weekday BETWEEN 1 AND 7),
      ADD CONSTRAINT opening_hours_order_check CHECK (closes_at > opens_at),
      -- Intervals on the same day must not overlap.
      ADD CONSTRAINT opening_hours_no_overlap EXCLUDE USING gist (
        business_id WITH =,
        weekday WITH =,
        int4range(
          (extract(epoch FROM opens_at) / 60)::int,
          (extract(epoch FROM closes_at) / 60)::int
        ) WITH &&
      )
  `);

  await knex.schema.createTable('time_off', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('business_id').notNullable().references('id').inTable('businesses').onDelete('CASCADE');
    t.timestamp('starts_at', { useTz: true }).notNullable();
    t.timestamp('ends_at', { useTz: true }).notNullable();
    t.text('reason');
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['business_id', 'starts_at']);
  });
  await knex.raw(
    'ALTER TABLE time_off ADD CONSTRAINT time_off_order_check CHECK (ends_at > starts_at)',
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('time_off');
  await knex.schema.dropTable('opening_hours');
}
