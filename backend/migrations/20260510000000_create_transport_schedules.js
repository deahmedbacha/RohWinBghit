/**
 * Migration: Create transport_schedules and transport_bookings tables
 * Supports the Bus & Train reservation module alongside covoiturage.
 */
exports.up = async function (knex) {
    // ── transport_schedules ─────────────────────────────────────────────
    await knex.schema.createTable('transport_schedules', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        t.string('type', 10).notNullable();                          // 'bus' | 'train'
        t.string('from_city', 100).notNullable();
        t.string('to_city', 100).notNullable();
        t.string('from_station', 200).nullable();
        t.string('to_station', 200).nullable();
        t.timestamp('departure_time').notNullable();
        t.timestamp('arrival_time').nullable();
        t.integer('duration_minutes').nullable();
        t.decimal('price', 10, 2).nullable();
        t.string('company_name', 200).nullable();                    // bus company name or "SNTF"
        t.string('train_class', 20).nullable();                      // null for bus, '1ere'/'2eme' for train
        t.integer('seats_available').nullable();
        t.boolean('is_available').defaultTo(true);
        t.timestamp('scraped_at').defaultTo(knex.fn.now());
        t.jsonb('raw_data').defaultTo('{}');
        t.timestamps(true, true);
    });

    await knex.raw(`
        CREATE INDEX idx_transport_schedules_search
        ON transport_schedules (type, from_city, to_city, departure_time)
    `);

    await knex.raw(`
        CREATE INDEX idx_transport_schedules_available
        ON transport_schedules (is_available)
    `);

    // ── transport_bookings ──────────────────────────────────────────────
    await knex.schema.createTable('transport_bookings', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        t.uuid('schedule_id').notNullable().references('id').inTable('transport_schedules').onDelete('CASCADE');
        t.integer('seats_booked').defaultTo(1);
        t.decimal('total_price', 10, 2).notNullable();
        t.string('status', 20).defaultTo('confirmed');               // 'confirmed' | 'cancelled'
        t.string('booking_reference', 20).unique().notNullable();    // BS-XXXXXX | TR-XXXXXX
        t.string('payment_method', 20).nullable();
        t.text('ticket_qr_data').nullable();                         // JSON stringified ticket data
        t.timestamps(true, true);
    });

    await knex.raw('CREATE INDEX idx_transport_bookings_user ON transport_bookings(user_id)');
    await knex.raw('CREATE INDEX idx_transport_bookings_schedule ON transport_bookings(schedule_id)');
    await knex.raw('CREATE INDEX idx_transport_bookings_reference ON transport_bookings(booking_reference)');
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('transport_bookings');
    await knex.schema.dropTableIfExists('transport_schedules');
};
