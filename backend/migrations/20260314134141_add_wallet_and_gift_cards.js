/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function(knex) {
  // Add wallet_balance to users
  await knex.schema.alterTable('users', (table) => {
    table.decimal('wallet_balance', 10, 2).defaultTo(0);
  });

  // Create gift_cards table
  await knex.schema.createTable('gift_cards', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    table.string('code', 50).notNullable().unique();
    table.decimal('amount', 10, 2).notNullable();
    table.boolean('is_used').defaultTo(false);
    table.uuid('used_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('used_at');
    table.timestamp('expires_at');
    table.timestamps(true, true);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('gift_cards');
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('wallet_balance');
  });
};
