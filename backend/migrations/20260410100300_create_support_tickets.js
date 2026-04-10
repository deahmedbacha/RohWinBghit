/**
 * Support Tickets
 * Lightweight in-app support channel for the Help Center.
 */

exports.up = async function (knex) {
    await knex.schema.createTable('support_tickets', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.string('subject', 200).notNullable();
        table.text('message').notNullable();
        table.enum('status', ['open', 'in_progress', 'resolved', 'closed'])
            .notNullable()
            .defaultTo('open');
        table.text('admin_response');
        table.timestamps(true, true);
    });

    await knex.raw('CREATE INDEX idx_support_tickets_user ON support_tickets(user_id, created_at DESC)');
    await knex.raw('CREATE INDEX idx_support_tickets_status ON support_tickets(status)');
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('support_tickets');
};
