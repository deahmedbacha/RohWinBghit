/**
 * Migration: Add Trip Waypoints and update Bookings for boarding points
 */

exports.up = async function (knex) {
    // 1. Create trip_waypoints table
    await knex.schema.createTable('trip_waypoints', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('trip_id')
            .notNullable()
            .references('id')
            .inTable('trips')
            .onDelete('CASCADE');
        table.string('city_name', 100).notNullable();
        table.string('wilaya_code', 5);
        table.integer('stop_order').notNullable(); // 1, 2, 3...
        table.time('estimated_arrival');
        table.integer('stop_duration_minutes').defaultTo(15);
        table.integer('available_seats_from_here').notNullable();
        table.integer('price_from_here').notNullable();
        table.timestamps(true, true);
    });

    // 2. Add boarding_waypoint_id to bookings table
    await knex.schema.table('bookings', (table) => {
        table.uuid('boarding_waypoint_id')
            .nullable()
            .references('id')
            .inTable('trip_waypoints')
            .onDelete('SET NULL');
    });

    // Indexes for frequent lookups
    await knex.raw('CREATE INDEX idx_trip_waypoints_trip_id ON trip_waypoints(trip_id)');
    await knex.raw('CREATE INDEX idx_trip_waypoints_city_name ON trip_waypoints(city_name)');
    await knex.raw('CREATE INDEX idx_bookings_boarding_waypoint ON bookings(boarding_waypoint_id)');
};

exports.down = async function (knex) {
    await knex.schema.table('bookings', (table) => {
        table.dropColumn('boarding_waypoint_id');
    });
    await knex.schema.dropTableIfExists('trip_waypoints');
};
