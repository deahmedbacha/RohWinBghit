/**
 * Quick script to create transport tables if they don't exist.
 * Run from your terminal: node create-transport-tables.js
 */
const knex = require('knex')(require('./knexfile').development);

async function createTables() {
  try {
    // Check if table exists
    const exists = await knex.schema.hasTable('transport_schedules');
    if (exists) {
      console.log('✅ transport_schedules table already exists');
    } else {
      console.log('Creating transport_schedules...');
      await knex.schema.createTable('transport_schedules', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.enum('type', ['bus', 'train']).notNullable().index();
        table.string('from_city').notNullable();
        table.string('to_city').notNullable();
        table.string('from_station');
        table.string('to_station');
        table.timestamp('departure_time').notNullable();
        table.timestamp('arrival_time');
        table.integer('duration_minutes');
        table.decimal('price', 10, 2);
        table.string('company_name');
        table.string('train_class');
        table.string('train_number');
        table.string('bus_station');
        table.integer('seats_available');
        table.boolean('is_available').defaultTo(true);
        table.timestamps(true, true);
      });
      // Composite index for fast search
      await knex.schema.raw(
        'CREATE INDEX idx_transport_schedules_search ON transport_schedules (type, from_city, to_city, departure_time)'
      );
      console.log('✅ transport_schedules created');
    }

    const exists2 = await knex.schema.hasTable('transport_bookings');
    if (exists2) {
      console.log('✅ transport_bookings table already exists');
    } else {
      console.log('Creating transport_bookings...');
      await knex.schema.createTable('transport_bookings', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        table.uuid('schedule_id').notNullable().references('id').inTable('transport_schedules').onDelete('CASCADE');
        table.integer('seats_booked').defaultTo(1);
        table.decimal('total_price', 10, 2);
        table.enum('status', ['pending', 'confirmed', 'cancelled']).defaultTo('confirmed');
        table.string('booking_reference').unique();
        table.string('payment_method').defaultTo('cash');
        table.text('ticket_qr_data');
        table.timestamps(true, true);
      });
      console.log('✅ transport_bookings created');
    }

    console.log('\n🎉 All transport tables are ready!');
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    await knex.destroy();
  }
}

createTables();
