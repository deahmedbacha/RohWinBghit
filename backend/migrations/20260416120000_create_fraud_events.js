exports.up = async function (knex) {
    await knex.schema.createTable('fraud_events', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        t.uuid('verification_id').references('id').inTable('identity_verifications').onDelete('SET NULL');
        t.string('event_type', 50).notNullable();
        t.string('severity', 20).notNullable().defaultTo('medium');
        t.text('reason');
        t.jsonb('ai_scores');
        t.uuid('reviewed_by').references('id').inTable('users');
        t.timestamp('reviewed_at');
        t.timestamp('created_at').defaultTo(knex.fn.now());
        t.index(['user_id']);
        t.index(['event_type']);
        t.index(['created_at']);
    });
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('fraud_events');
};
