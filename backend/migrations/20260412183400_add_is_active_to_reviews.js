/**
 * Add is_active column to Reviews Table
 */
exports.up = async function (knex) {
    const hasColumn = await knex.schema.hasColumn('reviews', 'is_active');
    if (!hasColumn) {
        return knex.schema.alterTable('reviews', table => {
            table.boolean('is_active').defaultTo(true);
        });
    }
};

exports.down = async function (knex) {
    const hasColumn = await knex.schema.hasColumn('reviews', 'is_active');
    if (hasColumn) {
        return knex.schema.alterTable('reviews', table => {
            table.dropColumn('is_active');
        });
    }
};
