/**
 * Give back the seats held by a booking, on the trip and on its stops.
 *
 * Mirror of the reservation made in BookingsController.create: a passenger
 * boarding at a stop only holds seats from that stop onwards. Must run inside a
 * transaction; the trip row is locked. Counters never exceed the car's capacity.
 *
 * @param {Object} booking row with trip_id, num_seats, boarding_waypoint_id
 * @returns {Promise<Object|undefined>} the locked trip row (before the update)
 */
async function restoreBookingSeats(trx, booking) {
    const trip = await trx('trips').where({ id: booking.trip_id }).forUpdate().first();
    if (!trip) return undefined;

    await trx('trips').where({ id: trip.id }).update({
        available_seats: Math.min(trip.available_seats + booking.num_seats, trip.total_seats),
        updated_at: new Date(),
    });

    let stops = trx('trip_waypoints').where({ trip_id: trip.id });
    if (booking.boarding_waypoint_id) {
        const boarding = await trx('trip_waypoints').where({ id: booking.boarding_waypoint_id }).first('stop_order');
        if (boarding) stops = stops.where('stop_order', '>=', boarding.stop_order);
    }
    await stops.update({
        available_seats_from_here: trx.raw('LEAST(available_seats_from_here + ?, ?)', [booking.num_seats, trip.total_seats]),
        updated_at: new Date(),
    });
    return trip;
}

module.exports = { restoreBookingSeats };
