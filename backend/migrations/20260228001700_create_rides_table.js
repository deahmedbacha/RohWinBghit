/**
 * Migration: Create `rides` table
 *
 * The `rides` table powers the on-demand real-time matching service —
 * distinct from `trips` (scheduled intercity rides).
 *
 * Money is stored as INTEGER centimes (1 DA = 100 centimes) to avoid
 * floating-point errors. Divide by 100 when displaying to users.
 */
exports.up = async function (knex) {
    await knex.schema.createTable('rides', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

        // Participants
        table.uuid('passenger_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.uuid('driver_id')
            .nullable()
            .references('id').inTable('users').onDelete('SET NULL');
        table.uuid('vehicle_id')
            .nullable()
            .references('id').inTable('vehicles').onDelete('SET NULL');

        // Status lifecycle
        table.enum('status', [
            'searching',      // Looking for a driver
            'matched',        // Driver accepted
            'driver_arriving',// Driver en route to pickup
            'in_progress',    // Passenger on board
            'completed',      // Trip finished
            'cancelled',      // Cancelled before/during
        ]).notNullable().defaultTo('searching');

        // Pickup
        table.decimal('pickup_lat', 10, 7).notNullable();
        table.decimal('pickup_lng', 10, 7).notNullable();
        table.text('pickup_address').notNullable();

        // Dropoff
        table.decimal('dropoff_lat', 10, 7).notNullable();
        table.decimal('dropoff_lng', 10, 7).notNullable();
        table.text('dropoff_address').notNullable();

        // Route metrics (populated by Mapbox at fare calculation time)
        table.integer('distance_meters').nullable();       // e.g. 12500 = 12.5km
        table.integer('duration_seconds').nullable();      // e.g. 1800  = 30min

        // Pricing (in centimes to avoid float errors)
        table.integer('base_fare').nullable();             // Raw fare before surge
        table.decimal('surge_multiplier', 4, 2).defaultTo(1.00);
        table.integer('final_fare').nullable();            // base_fare × surge_multiplier

        // Payment
        table.enum('payment_method', ['cash', 'cib', 'edahabia']).defaultTo('cash');
        table.enum('payment_status', ['pending', 'paid', 'refunded']).defaultTo('pending');

        // Cancellation
        table.enum('cancelled_by', ['passenger', 'driver', 'system']).nullable();
        table.text('cancel_reason').nullable();

        // Lifecycle timestamps
        table.timestamp('driver_arrived_at').nullable();
        table.timestamp('started_at').nullable();
        table.timestamp('completed_at').nullable();

        table.timestamps(true, true);  // created_at, updated_at
    });

    // Indexes for matching service queries
    await knex.raw('CREATE INDEX idx_rides_status      ON rides(status)');
    await knex.raw('CREATE INDEX idx_rides_passenger   ON rides(passenger_id)');
    await knex.raw('CREATE INDEX idx_rides_driver      ON rides(driver_id) WHERE driver_id IS NOT NULL');
    await knex.raw('CREATE INDEX idx_rides_created_at  ON rides(created_at DESC)');
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('rides');
};
