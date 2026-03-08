const knex = require('knex')(require('./knexfile').development);

async function test() {
  try {
    const from_city = 'Tlemcen';
    const to_city = 'Chlef';
    const seats = 1;

    let query = knex('trips')
      .join('users', 'trips.driver_id', 'users.id')
      .select('trips.id', 'trips.from_city', 'trips.to_city')
      .where({'trips.status': 'active', 'users.is_active': true});

    // Waypoint Search Logic: Origin
    if (from_city) {
        query = query.where(function () {
            const subquery = this.db('trip_waypoints')
                .select('trip_id')
                .where('city_name', 'ILIKE', `%${from_city}%`)
                .where('available_seats_from_here', '>=', parseInt(seats || 1));

            this.where('trips.from_city', 'ILIKE', `%${from_city}%`)
                .andWhere('trips.available_seats', '>=', parseInt(seats || 1))
                .orWhereIn('trips.id', subquery);
        }.bind({db: knex}));
    }

    // Waypoint Search Logic: Destination
    if (to_city) {
        query = query.where(function () {
            const subquery = this.db('trip_waypoints')
                .select('trip_id')
                .where('city_name', 'ILIKE', `%${to_city}%`);

            this.where('trips.to_city', 'ILIKE', `%${to_city}%`)
                .orWhereIn('trips.id', subquery);
        }.bind({db: knex}));
    }

    const results = await query;
    console.log("Search Results:", results);
  } catch (e) {
    console.error(e);
  } finally {
    await knex.destroy();
  }
}

test();
