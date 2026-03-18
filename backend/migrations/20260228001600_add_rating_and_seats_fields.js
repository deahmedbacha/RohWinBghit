/**
 * Migration: Add rating fields to users + seats_available to vehicles
 *
 * Adds:
 *   - users.rating_avg    (cached average — updated on every new review)
 *   - users.rating_count  (total review count)
 *   - vehicles.seats_available  (default seat capacity used during ride matching)
 */
exports.up = async function (knex) {
    await knex.schema.alterTable('users', (table) => {
        table.decimal('rating_avg', 3, 2).defaultTo(5.00);
        table.integer('rating_count').defaultTo(0);
    });

    await knex.schema.alterTable('vehicles', (table) => {
        table.smallint('seats_available').defaultTo(4);
    });
};

exports.down = async function (knex) {
    await knex.schema.alterTable('users', (table) => {
        table.dropColumn('rating_avg');
        table.dropColumn('rating_count');
    });

    await knex.schema.alterTable('vehicles', (table) => {
        table.dropColumn('seats_available');
    });
};
