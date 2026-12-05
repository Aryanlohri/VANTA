import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE auth.subscriptions ALTER COLUMN reviews_limit SET DEFAULT 4');
  await knex('auth.subscriptions')
    .where('reviews_limit', '>', 4)
    .update({ reviews_limit: 4, updated_at: knex.fn.now() });

  await knex.raw(`
    UPDATE auth.subscriptions
    SET
      current_period_start = COALESCE(current_period_start, now()),
      current_period_end = COALESCE(current_period_end, now() + interval '1 month')
    WHERE current_period_start IS NULL OR current_period_end IS NULL
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE auth.subscriptions ALTER COLUMN reviews_limit SET DEFAULT 5');
}
