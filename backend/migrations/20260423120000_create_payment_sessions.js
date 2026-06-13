exports.up = async function (knex) {
    await knex.schema.createTable('payment_sessions', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        t.string('purpose', 30).notNullable(); // 'booking' | 'wallet_recharge'
        t.uuid('booking_id').nullable().references('id').inTable('bookings').onDelete('SET NULL');
        t.jsonb('booking_intent').nullable(); // stashed booking args when paying before creating the booking
        t.string('provider', 20).notNullable().defaultTo('chargily');
        t.string('provider_checkout_id', 100).nullable();
        t.string('payment_method', 20).notNullable(); // 'cib' | 'edahabia'
        t.decimal('amount', 12, 2).notNullable();
        t.string('currency', 10).notNullable().defaultTo('dzd');
        t.string('status', 20).notNullable().defaultTo('pending'); // pending | paid | failed | canceled | expired
        t.text('checkout_url').nullable();
        t.jsonb('provider_payload').nullable();
        t.timestamp('paid_at').nullable();
        t.timestamps(true, true);
    });

    await knex.raw('CREATE INDEX idx_payment_sessions_user ON payment_sessions(user_id)');
    await knex.raw('CREATE INDEX idx_payment_sessions_provider_id ON payment_sessions(provider_checkout_id)');
    await knex.raw('CREATE INDEX idx_payment_sessions_status ON payment_sessions(status)');
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('payment_sessions');
};
