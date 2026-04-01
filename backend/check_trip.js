const knex = require('knex');
const config = require('./knexfile.js');

const db = knex(config.development);

async function check() {
    try {
        const trips = await db('trips').orderBy('created_at', 'desc').limit(5);
        console.log("Recent trips:");
        for (const t of trips) {
            console.log(`ID: ${t.id}, Driver: ${t.driver_id}, From: ${t.from_city}, To: ${t.to_city}, Dep: ${t.departure_date} ${t.departure_time}, Seats: ${t.available_seats}/${t.total_seats}, Status: ${t.status}`);
        }
    } catch (e) {
        console.error(e);
    } finally {
        await db.destroy();
    }
}
check();
