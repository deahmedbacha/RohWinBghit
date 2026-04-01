const knex = require('knex');
const config = require('./knexfile.js');
const db = knex(config.development);

async function fixTrips() {
    try {
        const rowsAffected = await db('trips').whereNull('total_seats').update({
            total_seats: db.raw('available_seats')
        });
        console.log(`Successfully updated ${rowsAffected} trips!`);
    } catch (e) {
        console.error('Failed to fix trips:', e);
    } finally {
        await db.destroy();
    }
}
fixTrips();
