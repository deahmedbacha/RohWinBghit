/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function (knex) {
    const hasUsersPresence = await knex.schema.hasColumn('users', 'is_online');
    if (!hasUsersPresence) {
        await knex.schema.alterTable('users', function (table) {
            table.boolean('is_online').defaultTo(false);
            table.timestamp('last_seen_at');
        });
    }
};

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function (knex) {
    await knex.schema.alterTable('users', function (table) {
        table.dropColumn('last_seen_at');
        table.dropColumn('is_online');
    });
};
