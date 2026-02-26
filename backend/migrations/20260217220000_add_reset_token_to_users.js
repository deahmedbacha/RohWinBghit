/**
 * Add password reset token fields to users table
 */
exports.up = async function (knex) {
    const hasResetToken = await knex.schema.hasColumn('users', 'reset_token_hash');
    if (!hasResetToken) {
        return knex.schema.alterTable('users', (table) => {
            table.string('reset_token_hash', 64).nullable();
            table.timestamp('reset_token_expires_at').nullable();
        });
    }
};

exports.down = function (knex) {
    return knex.schema.alterTable('users', (table) => {
        table.dropColumn('reset_token_hash');
        table.dropColumn('reset_token_expires_at');
    });
};
