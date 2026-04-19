const knex = require('./src/config/database');
const db = require('knex')(knex);

async function check() {
    try {
        const requests = await db('trip_requests')
            .select('id', 'passenger_id', 'from_wilaya_code', 'to_wilaya_code', 'status', 'proposed_trip_id', 'proposed_by_driver_id')
            .orderBy('created_at', 'desc')
            .limit(10);
        console.log('Trip requests:', JSON.stringify(requests, null, 2));
    } catch (e) {
        console.error('Error:', e);
    } finally {
        process.exit();
    }
}
check();
