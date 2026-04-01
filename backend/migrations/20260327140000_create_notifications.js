/**
 * Create notifications table for in-app notification system
 */
exports.up = async function (knex) {
    await knex.schema.createTable('notifications', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id').notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.string('type', 50).notNullable().defaultTo('system');
        // ^ Types: booking_new, booking_confirmed, booking_cancelled,
        //          trip_cancelled, trip_reminder, payment_received,
        //          review_received, welcome, system
        table.string('title', 255).notNullable();
        table.text('message').notNullable();
        table.string('icon', 50).defaultTo('notifications');  // Material icon name
        table.string('color', 30).defaultTo('green');          // Brand color key
        table.jsonb('data').defaultTo('{}');                    // Extra payload (tripId, bookingId, etc.)
        table.string('action_url', 500);                       // Deep link path e.g. /passenger/bookings/xxx
        table.boolean('is_read').defaultTo(false);
        table.timestamp('read_at');
        table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    });

    await knex.raw('CREATE INDEX idx_notifications_user_id ON notifications(user_id)');
    await knex.raw('CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = false');
    await knex.raw('CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC)');
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('notifications');
};
