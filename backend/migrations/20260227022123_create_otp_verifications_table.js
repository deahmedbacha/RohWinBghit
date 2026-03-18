/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function (knex) {
    return knex.schema.createTable('otp_verifications', (table) => {
        table.increments('id').primary();
        table.string('phone').notNullable();
        table.string('otp_hash').notNullable();
        table.string('role').defaultTo('passenger');
        table.timestamp('expires_at').notNullable();
        table.timestamps(true, true);

        table.index(['phone', 'otp_hash']);
    });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function (knex) {
    return knex.schema.dropTable('otp_verifications');
};
