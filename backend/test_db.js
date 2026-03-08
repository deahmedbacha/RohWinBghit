const knex = require('knex')(require('./knexfile').development);

async function test() {
  try {
    const from_city = 'Tlemcen';
    const to_city = 'Chlef';
    const seats = 1;
    const date = '2026-03-09'; // 9 mars 2026

    let query = knex('trips')
      .join('users', 'trips.driver_id', 'users.id')
      .select('trips.id', 'trips.from_city', 'trips.to_city', 'trips.departure_time')
      .where({'trips.status': 'active', 'users.is_active': true});

    // Waypoint Search Logic: Origin
    if (from_city) {
        query = query.where(function (qb) {
            const subquery = knex('trip_waypoints')
                .select('trip_id')
                .where('city_name', 'ILIKE', `%${from_city}%`)
                .where('available_seats_from_here', '>=', parseInt(seats || 1));

            qb.where('trips.from_city', 'ILIKE', `%${from_city}%`)
                .andWhere('trips.available_seats', '>=', parseInt(seats || 1))
                .orWhereIn('trips.id', subquery);
        });
    }

    // Waypoint Search Logic: Destination
    if (to_city) {
        query = query.where(function (qb) {
            const subquery = knex('trip_waypoints')
                .select('trip_id')
                .where('city_name', 'ILIKE', `%${to_city}%`);

            qb.where('trips.to_city', 'ILIKE', `%${to_city}%`)
                .orWhereIn('trips.id', subquery);
        });
    }

    if (date) query = query.whereRaw('DATE(trips.departure_time) = ?', [date.includes('T') ? date.split('T')[0] : date]);

    console.log("SQL:", query.toString());
    const results = await query;
    console.log("Search Results:", results);
  } catch (e) {
    console.error(e);
  } finally {
    await knex.destroy();
  }
}

test();
