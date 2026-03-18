exports.up = function (knex) {
    return knex.schema.createTable('trip_requests', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        t.uuid('passenger_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        t.integer('from_wilaya_code').notNullable();
        t.integer('to_wilaya_code').notNullable();
        t.date('date').notNullable();
        t.integer('seats').notNullable().defaultTo(1);
        t.enum('status', ['open', 'fulfilled', 'expired', 'cancelled']).defaultTo('open');
        t.timestamp('expires_at').notNullable()
            .defaultTo(knex.raw("NOW() + INTERVAL '7 days'"));
        t.timestamps(true, true);
    });
};

exports.down = function (knex) {
    return knex.schema.dropTableIfExists('trip_requests');
};
