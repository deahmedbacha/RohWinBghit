/**
 * Driver cash-out requests. A driver's carpool earnings are computed from
 * confirmed bookings (95% net after the platform fee); this table records
 * the money they ask to pull out, to BaridiMob / CCP or cash, and tracks it
 * through pending → processing → paid (or rejected).
 *
 * Withdrawable balance = totalNet − SUM(amount of requests not rejected).
 */
exports.up = async (knex) => {
    await knex.schema.createTable('withdrawal_requests', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        t.uuid('driver_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        t.string('reference', 24).notNullable().unique(); // WD-XXXX-XXXX
        t.decimal('amount', 10, 2).notNullable();         // requested gross (DZD)
        t.decimal('fee', 10, 2).notNullable().defaultTo(0); // express fee
        t.decimal('net_amount', 10, 2).notNullable();     // amount - fee (what driver receives)
        t.string('method', 16).notNullable();             // baridimob | ccp | cash
        t.string('speed', 16).notNullable().defaultTo('standard'); // express | standard
        t.jsonb('details').notNullable().defaultTo('{}'); // { accountName, accountNumber, phone, agency }
        t.string('status', 16).notNullable().defaultTo('pending'); // pending | processing | paid | rejected
        t.string('note', 255);                            // admin note / rejection reason
        t.timestamp('processed_at');
        t.timestamps(true, true);
        t.index(['driver_id', 'status']);
    });
};

exports.down = async (knex) => {
    await knex.schema.dropTableIfExists('withdrawal_requests');
};
