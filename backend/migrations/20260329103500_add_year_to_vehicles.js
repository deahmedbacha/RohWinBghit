/**
 * Add year column to vehicles table
 */
exports.up = async function (knex) {
    const hasYear = await knex.schema.hasColumn('vehicles', 'year');
    if (!hasYear) {
        return knex.schema.alterTable('vehicles', table => {
            table.integer('year');
        });
    }
};

exports.down = function (knex) {
    return knex.schema.table('vehicles', table => {
        table.dropColumn('year');
    });
};
