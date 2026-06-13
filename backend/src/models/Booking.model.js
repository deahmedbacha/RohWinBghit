/**
 * Booking Model
 * Represents trip bookings made by passengers
 */

class BookingModel {
  constructor(knex) {
    this.knex = knex;
    this.tableName = 'bookings';
  }

  /**
   * Create a new booking
   * @param {Object} bookingData - Booking data
   * @returns {Promise<Object>} Created booking
   */
  async create(bookingData) {
    const [booking] = await this.knex(this.tableName)
      .insert({
        trip_id: bookingData.trip_id,
        passenger_id: bookingData.passenger_id,
        num_seats: bookingData.num_seats || 1,
        total_price: bookingData.total_price,
        status: bookingData.status || 'pending',
        payment_status: bookingData.payment_status || 'unpaid',
        payment_method: bookingData.payment_method,
        created_at: new Date(),
        updated_at: new Date()
      })
      .returning('*');

    return this.format(booking);
  }

  /**
   * Find booking by ID
   * @param {string} id - Booking ID
   * @returns {Promise<Object|null>} Booking object
   */
  async findById(id) {
    const booking = await this.knex(this.tableName)
      .where({ id })
      .first();
    return booking ? this.format(booking) : null;
  }

  /**
   * Find booking by ID with full details
   * @param {string} id - Booking ID
   * @returns {Promise<Object|null>} Booking with details
   */
  async findByIdWithDetails(id) {
    const booking = await this.knex(this.tableName)
      .select(
        'bookings.*',
        'trips.departure_time',
        'trips.estimated_arrival',
        'trips.duration_minutes',
        'trips.from_city',
        'trips.to_city',
        'passenger.first_name as passenger_first_name',
        'passenger.last_name as passenger_last_name',
        'passenger.avatar_url as passenger_avatar',
        'driver.id as driver_id',
        'driver.first_name as driver_first_name',
        'driver.last_name as driver_last_name',
        'driver.avatar_url as driver_avatar',
        'driver.phone as driver_phone'
      )
      .from(this.tableName)
      .join('trips', 'bookings.trip_id', 'trips.id')
      .join('users as passenger', 'bookings.passenger_id', 'passenger.id')
      .join('users as driver', 'trips.driver_id', 'driver.id')
      .where('bookings.id', id)
      .first();

    if (!booking) return null;

    const formatted = this.format(booking);

    formatted.trip = {
      id: booking.trip_id,
      departure: {
        date: booking.departure_time,
        time: booking.departure_time
      },
      estimatedArrival: booking.estimated_arrival,
      durationMinutes: booking.duration_minutes,
      from: { city: booking.from_city },
      to: { city: booking.to_city },
      driverId: booking.driver_id,
      driver: {
        id: booking.driver_id,
        firstName: booking.driver_first_name,
        lastName: booking.driver_last_name,
        fullName: `${booking.driver_first_name} ${booking.driver_last_name}`,
        avatarUrl: booking.driver_avatar,
        phone: booking.driver_phone
      }
    };

    const waypoints = await this.knex('trip_waypoints')
      .where('trip_id', booking.trip_id)
      .orderBy('stop_order', 'asc');

    if (waypoints && waypoints.length > 0) {
      formatted.trip.waypoints = waypoints.map(wp => ({
        id: wp.id,
        cityName: wp.city_name,
        wilayaCode: wp.wilaya_code,
        stopOrder: wp.stop_order,
        estimatedArrival: wp.estimated_arrival,
        stopDurationMinutes: wp.stop_duration_minutes,
        availableSeatsFromHere: wp.available_seats_from_here,
        priceFromHere: wp.price_from_here
      }));
    }

    formatted.passenger = {
      id: booking.passenger_id,
      firstName: booking.passenger_first_name,
      lastName: booking.passenger_last_name,
      fullName: `${booking.passenger_first_name} ${booking.passenger_last_name}`,
      avatarUrl: booking.passenger_avatar
    };

    return formatted;
  }

  /**
   * Find bookings by passenger ID
   * @param {string} passengerId - Passenger ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Bookings list
   */
  async findByPassengerId(passengerId, options = {}) {
    const { status, limit = 20, offset = 0 } = options;

    let query = this.knex(this.tableName)
      .where('passenger_id', passengerId);

    if (status) {
      query = query.where('status', status);
    }

    const bookings = await query
      .limit(limit)
      .offset(offset)
      .orderBy('created_at', 'desc');

    return bookings.map(b => this.format(b));
  }

  /**
   * Find bookings by passenger ID with full details
   * @param {string} passengerId - Passenger ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Bookings list with details
   */
  async findByPassengerIdWithDetails(passengerId, options = {}) {
    const { status, limit = 20, offset = 0 } = options;

    let query = this.knex(this.tableName)
      .select(
        'bookings.*',
        'trips.departure_time',
        'trips.estimated_arrival',
        'trips.duration_minutes',
        'trips.from_city',
        'trips.to_city',
        'driver.id as driver_id',
        'driver.first_name as driver_first_name',
        'driver.last_name as driver_last_name',
        'driver.avatar_url as driver_avatar'
      )
      .from(this.tableName)
      .join('trips', 'bookings.trip_id', 'trips.id')
      .join('users as driver', 'trips.driver_id', 'driver.id')
      .where('bookings.passenger_id', passengerId);

    if (status) {
      query = query.where('bookings.status', status);
    }

    const bookings = await query
      .limit(limit)
      .offset(offset)
      .orderBy('bookings.created_at', 'desc');

    const tripIds = [...new Set(bookings.map(b => b.trip_id))];
    let waypointsMap = {};

    if (tripIds.length > 0) {
      const waypoints = await this.knex('trip_waypoints')
        .whereIn('trip_id', tripIds)
        .orderBy('stop_order', 'asc');

      waypoints.forEach(wp => {
        if (!waypointsMap[wp.trip_id]) waypointsMap[wp.trip_id] = [];
        waypointsMap[wp.trip_id].push({
          id: wp.id,
          cityName: wp.city_name,
          wilayaCode: wp.wilaya_code,
          stopOrder: wp.stop_order,
          estimatedArrival: wp.estimated_arrival,
          stopDurationMinutes: wp.stop_duration_minutes,
          availableSeatsFromHere: wp.available_seats_from_here,
          priceFromHere: wp.price_from_here
        });
      });
    }

    return bookings.map(booking => {
      const formatted = this.format(booking);
      formatted.trip = {
        id: booking.trip_id,
        departure: {
          date: booking.departure_time,
          time: booking.departure_time
        },
        estimatedArrival: booking.estimated_arrival,
        durationMinutes: booking.duration_minutes,
        from: {
          city: booking.from_city
        },
        to: {
          city: booking.to_city
        },
        driverId: booking.driver_id,
        driver: {
          id: booking.driver_id,
          firstName: booking.driver_first_name,
          lastName: booking.driver_last_name,
          fullName: `${booking.driver_first_name} ${booking.driver_last_name}`,
          avatarUrl: booking.driver_avatar
        }
      };

      if (waypointsMap[booking.trip_id]) {
        formatted.trip.waypoints = waypointsMap[booking.trip_id];
      }

      return formatted;
    });
  }

  /**
   * Find bookings by driver ID
   * @param {string} driverId - Driver ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Bookings list
   */
  async findByDriverId(driverId, options = {}) {
    const { status, limit = 20, offset = 0 } = options;

    const query = this.knex(this.tableName)
      .join('trips', 'bookings.trip_id', 'trips.id')
      .where('trips.driver_id', driverId)
      .select('bookings.*');

    if (status) {
      query.where('bookings.status', status);
    }

    const bookings = await query
      .limit(limit)
      .offset(offset)
      .orderBy('bookings.created_at', 'desc');

    return bookings.map(b => this.format(b));
  }

  /**
   * Find bookings for a specific trip with passenger details
   * @param {string} tripId - Trip ID
   * @returns {Promise<Array>} Bookings list with details
   */
  async findByTripId(tripId) {
    const bookings = await this.knex(this.tableName)
      .select(
        'bookings.*',
        'passenger.first_name as passenger_first_name',
        'passenger.last_name as passenger_last_name',
        'passenger.avatar_url as passenger_avatar'
      )
      .from(this.tableName)
      .join('users as passenger', 'bookings.passenger_id', 'passenger.id')
      .where('bookings.trip_id', tripId)
      .orderBy('bookings.created_at', 'desc');

    return bookings.map(booking => {
      const formatted = this.format(booking);
      formatted.passenger = {
        id: booking.passenger_id,
        firstName: booking.passenger_first_name,
        lastName: booking.passenger_last_name,
        fullName: `${booking.passenger_first_name} ${booking.passenger_last_name}`,
        avatarUrl: booking.passenger_avatar
      };
      return formatted;
    });
  }


  /**
   * Update booking status
   * @param {string} id - Booking ID
   * @param {string} status - New status
   * @returns {Promise<Object>} Updated booking
   */
  async updateStatus(id, status) {
    const [booking] = await this.knex(this.tableName)
      .where({ id })
      .update({
        status,
        updated_at: new Date()
      })
      .returning('*');

    return this.format(booking);
  }

  /**
   * Format booking object
   * @param {Object} booking - Raw booking object
   * @returns {Object} Formatted booking
   */
  format(booking) {
    if (!booking) return null;

    return {
      id: booking.id,
      tripId: booking.trip_id,
      passengerId: booking.passenger_id,
      numSeats: booking.num_seats,
      totalPrice: booking.total_price,
      status: booking.status,
      paymentStatus: booking.payment_status,
      paymentMethod: booking.payment_method,
      cancelReason: booking.cancel_reason,
      checkedInAt: booking.checked_in_at || null,
      driverFaceVerifiedAt: booking.driver_face_verified_at || null,
      passengerFaceVerifiedAt: booking.passenger_face_verified_at || null,
      createdAt: booking.created_at,
      updatedAt: booking.updated_at
    };
  }
}

module.exports = BookingModel;
