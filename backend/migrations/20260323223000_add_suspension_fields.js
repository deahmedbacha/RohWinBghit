/**
 * Add Account Suspension and Fraud Decay Tracking
 */

exports.up = async function (knex) {
    await knex.schema.alterTable('users', (table) => {
        table.boolean('is_suspended').defaultTo(false);
        table.timestamp('last_fraud_at').nullable();
    });
};

exports.down = async function (knex) {
    await knex.schema.alterTable('users', (table) => {
        table.dropColumn('is_suspended');
        table.dropColumn('last_fraud_at');
    });
};
