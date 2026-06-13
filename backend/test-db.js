const knex = require('knex');
const config = require('./knexfile');
const db = knex(config.development);

async function test() {
    try {
        const trips = await db('trips').where('status', 'active').limit(1);
        console.log(trips);
    } catch(e) {
        console.error(e);
    } finally {
        process.exit();
    }
}
test();
