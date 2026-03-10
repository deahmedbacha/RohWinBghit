/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
    // 1. Add fields to users table
    await knex.schema.alterTable('users', (table) => {
        table.string('identity_status', 20).defaultTo('unverified');
        table.timestamp('identity_verified_at', { useTz: true });
        table.text('identity_rejection_reason');
    });

    // Add CHECK constraint
    await knex.raw(`
      ALTER TABLE users 
      ADD CONSTRAINT users_identity_status_check 
      CHECK (identity_status IN ('unverified', 'pending', 'verified', 'rejected'))
    `);

    // 2. Create identity_verifications table
    await knex.schema.createTable('identity_verifications', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        table.string('status', 20).defaultTo('pending');

        // ID Card
        table.text('id_card_front_url');
        table.text('id_card_back_url');
        table.string('id_card_number', 50);

        // Face
        table.text('selfie_url');
        table.float('liveness_score');
        table.float('face_match_score');

        // Admin tracking
        table.uuid('reviewed_by').references('id').inTable('users').onDelete('SET NULL');
        table.timestamp('reviewed_at', { useTz: true });
        table.text('rejection_reason');
        table.integer('attempt_count').defaultTo(1);

        table.timestamps(true, true);
    });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('identity_verifications');

    await knex.raw('ALTER TABLE users DROP CONSTRAINT IF EXISTS users_identity_status_check');

    await knex.schema.alterTable('users', (table) => {
        table.dropColumn('identity_status');
        table.dropColumn('identity_verified_at');
        table.dropColumn('identity_rejection_reason');
    });
};
