/**
 * Check-in at trip start: QR token + mutual face verification timestamps.
 * checked_in_at IS NULL on a confirmed booking after the trip starts = no-show.
 */
exports.up = async (knex) => {
    await knex.schema.alterTable('bookings', (t) => {
        t.string('checkin_token', 64).nullable().unique();
        t.timestamp('checkin_token_expires_at').nullable();
        t.timestamp('driver_face_verified_at').nullable();
        t.timestamp('passenger_face_verified_at').nullable();
        t.timestamp('checked_in_at').nullable();
    });
};

exports.down = async (knex) => {
    await knex.schema.alterTable('bookings', (t) => {
        t.dropColumn('checkin_token');
        t.dropColumn('checkin_token_expires_at');
        t.dropColumn('driver_face_verified_at');
        t.dropColumn('passenger_face_verified_at');
        t.dropColumn('checked_in_at');
    });
};
