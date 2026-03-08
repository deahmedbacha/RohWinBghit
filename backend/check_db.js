const knex = require('knex')(require('./knexfile').development);

async function check() {
  try {
    const trips = await knex('trips').orderBy('created_at', 'desc').limit(2);
    console.log("Recent Trips:", JSON.stringify(trips.map(t => ({ id: t.id, from: t.from_city, to: t.to_city })), null, 2));
    
    const waypoints = await knex('trip_waypoints').select('*');
    console.log("All Waypoints:", JSON.stringify(waypoints, null, 2));
  } catch(e) {
    console.error(e);
  } finally {
    await knex.destroy();
  }
}
check();
