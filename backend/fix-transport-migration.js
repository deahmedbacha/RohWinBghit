/**
 * Fix: Drop tables created by the quick script so the proper knex migration
 * can run and be tracked in knex_migrations.
 *
 * Run: node fix-transport-migration.js
 * Then: npx knex migrate:latest
 */
const knex = require('knex')(require('./knexfile').development);

async function fix() {
    try {
        console.log('Dropping transport_bookings...');
        await knex.schema.dropTableIfExists('transport_bookings');
        console.log('Dropping transport_schedules...');
        await knex.schema.dropTableIfExists('transport_schedules');
        console.log('✅ Tables dropped. Now run: npx knex migrate:latest');
    } catch (err) {
        console.error('❌ Error:', err.message);
    } finally {
        await knex.destroy();
    }
}

fix();
