/**
 * Migration: Create `earnings` table
 *
 * Records every earning event for a driver — both from scheduled trips
 * (bookings) and on-demand rides. Exactly one of ride_id or booking_id
 * must be non-null (enforced in application code).
 *
 * All amounts in INTEGER centimes (1 DA = 100 centimes).
 */
exports.up = async function (knex) {
    await knex.schema.createTable('earnings', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

        table.uuid('driver_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');

        // Exactly one of these will be set
        table.uuid('ride_id')
            .nullable()
            .references('id').inTable('rides').onDelete('SET NULL');
        table.uuid('booking_id')
            .nullable()
            .references('id').inTable('bookings').onDelete('SET NULL');

        // Financials (centimes)
        table.integer('gross_amount').notNullable();    // Full fare paid by passenger
        table.integer('platform_fee').notNullable();    // Platform cut (e.g. 15%)
        table.integer('net_amount').notNullable();      // What driver keeps

        table.timestamp('earned_at').notNullable().defaultTo(knex.fn.now());
        table.timestamps(true, true);
    });

    // Earnings tracker needs driver + time range queries
    await knex.raw('CREATE INDEX idx_earnings_driver_date ON earnings(driver_id, earned_at DESC)');
    await knex.raw('CREATE INDEX idx_earnings_ride        ON earnings(ride_id)    WHERE ride_id    IS NOT NULL');
    await knex.raw('CREATE INDEX idx_earnings_booking     ON earnings(booking_id) WHERE booking_id IS NOT NULL');
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('earnings');
};
