/**
 * Add Driver Scoring System Fields
 */

exports.up = async function (knex) {
    await knex.schema.alterTable('users', (table) => {
        table.decimal('driver_score', 5, 2).defaultTo(100.00);
        table.integer('completed_rides').defaultTo(0);
        table.integer('accepted_rides').defaultTo(0);
        table.integer('cancelled_rides').defaultTo(0);
        table.integer('average_response_time_sec').defaultTo(5); // Default fast
        table.integer('fraud_flags').defaultTo(0);
        table.timestamp('last_active_at').defaultTo(knex.fn.now());
        
        // Critical for fast multi-tenant queries during dispatch
        table.index('driver_score');
    });
};

exports.down = async function (knex) {
    await knex.schema.alterTable('users', (table) => {
        table.dropIndex('driver_score');
        table.dropColumn('driver_score');
        table.dropColumn('completed_rides');
        table.dropColumn('accepted_rides');
        table.dropColumn('cancelled_rides');
        table.dropColumn('average_response_time_sec');
        table.dropColumn('fraud_flags');
        table.dropColumn('last_active_at');
    });
};
