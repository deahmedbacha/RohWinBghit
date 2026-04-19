exports.up = async function (knex) {
  // Drop the existing status constraint
  await knex.raw('ALTER TABLE trip_requests DROP CONSTRAINT IF EXISTS trip_requests_status_check');
  
  // Add new columns
  await knex.schema.alterTable('trip_requests', (t) => {
    t.uuid('proposed_trip_id').references('id').inTable('trips').onDelete('SET NULL');
    t.uuid('proposed_by_driver_id').references('id').inTable('users').onDelete('SET NULL');
    t.string('time_preference', 20).defaultTo('Matin');
    t.text('note').nullable();
  });

  // Update existing rows
  await knex('trip_requests').where({ status: 'open' }).update({ status: 'pending' });

  // Add the new constraint
  await knex.raw(`
    ALTER TABLE trip_requests
      ADD CONSTRAINT trip_requests_status_check
        CHECK (status IN ('pending','trip_proposed','confirmed','cancelled','expired'))
  `);
};

exports.down = async function (knex) {
  // Revert constraint
  await knex.raw('ALTER TABLE trip_requests DROP CONSTRAINT IF EXISTS trip_requests_status_check');
  
  // Revert data
  await knex('trip_requests').where({ status: 'pending' }).update({ status: 'open' });
  await knex('trip_requests').where({ status: 'trip_proposed' }).update({ status: 'open' });
  await knex('trip_requests').where({ status: 'confirmed' }).update({ status: 'fulfilled' });

  // Add back old constraint
  await knex.raw(`
    ALTER TABLE trip_requests
      ADD CONSTRAINT trip_requests_status_check
        CHECK (status IN ('open','fulfilled','expired','cancelled'))
  `);

  // Drop columns
  await knex.schema.alterTable('trip_requests', (t) => {
    t.dropColumn('proposed_trip_id');
    t.dropColumn('proposed_by_driver_id');
    t.dropColumn('time_preference');
    t.dropColumn('note');
  });
};
