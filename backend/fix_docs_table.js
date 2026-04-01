const knex = require('knex')(require('./knexfile').development);

async function fix() {
    const has = await knex.schema.hasColumn('vehicle_documents', 'file_name');
    if (!has) {
        await knex.schema.alterTable('vehicle_documents', (t) => {
            t.string('file_name');
        });
        console.log('Added file_name column to vehicle_documents');
    } else {
        console.log('file_name column already exists');
    }
    await knex.destroy();
}
fix();
