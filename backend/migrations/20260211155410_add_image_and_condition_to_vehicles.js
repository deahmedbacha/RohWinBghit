/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
    const hasImage = await knex.schema.hasColumn('vehicles', 'image_url');
    const hasCondition = await knex.schema.hasColumn('vehicles', 'condition');
    if (!hasImage || !hasCondition) {
        return knex.schema.alterTable('vehicles', table => {
            if (!hasImage) table.string('image_url');
            if (!hasCondition) table.enum('condition', ['new', 'excellent', 'good', 'fair']).defaultTo('good');
        });
    }
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function (knex) {
    return knex.schema.table('vehicles', table => {
        table.dropColumn('image_url');
        table.dropColumn('condition');
    });
};
