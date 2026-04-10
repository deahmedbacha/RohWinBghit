exports.up = (knex) => knex.schema.createTable('platform_settings', (t) => {
  t.increments('id');
  t.string('platformName').defaultTo('RohWinBghit');
  t.string('language').defaultTo('fr');
  t.integer('commission').defaultTo(10);
  t.integer('minPrice').defaultTo(200);
  t.integer('maxPrice').defaultTo(15000);
  t.boolean('mandatoryVerification').defaultTo(true);
  t.boolean('rateLimiting').defaultTo(true);
  t.boolean('admin2fa').defaultTo(false);
  t.boolean('welcomeEmail').defaultTo(true);
  t.boolean('bookingNotifications').defaultTo(true);
  t.timestamp('updated_at').defaultTo(knex.fn.now());
});

exports.down = (knex) => knex.schema.dropTable('platform_settings');
