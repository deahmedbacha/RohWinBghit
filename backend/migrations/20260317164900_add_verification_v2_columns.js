/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function(knex) {
  // Add new columns to support the V2 video liveness flow
  await knex.schema.alterTable('identity_verifications', table => {
    table.text('video_url');
    table.string('role', 20).defaultTo('passenger');
    table.float('ai_score');
    table.float('antispoof_score');
    table.jsonb('ai_raw_result');
    table.timestamp('processed_at');
  });

  // Since status has a fixed set of values, we might need to modify it depending on how it's stored,
  // but status is defined as string(20) without a CHECK constraint in the original migration,
  // so we can safely store new statuses like 'processing', 'pending_review', 'verified', 'rejected'.
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function(knex) {
  await knex.schema.alterTable('identity_verifications', table => {
    table.dropColumn('video_url');
    table.dropColumn('role');
    table.dropColumn('ai_score');
    table.dropColumn('antispoof_score');
    table.dropColumn('ai_raw_result');
    table.dropColumn('processed_at');
  });
};
