const knexConfig = require('./knexfile').development;
const knex = require('knex')(knexConfig);

async function run() {
    try {
        const vehicles = await knex('vehicles')
            .select('id', 'make', 'model', 'image_url', 'condition')
            .orderBy('created_at', 'desc')
            .limit(3);
        console.log(JSON.stringify(vehicles, null, 2));
    } catch (error) {
        console.error("Error:", error);
    } finally {
        knex.destroy();
    }
}
run();
