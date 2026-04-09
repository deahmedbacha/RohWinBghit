/**
 * Add parsed card data columns to identity_verifications
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function(knex) {
  await knex.schema.alterTable('identity_verifications', table => {
    table.string('card_last_name', 100);
    table.string('card_first_name', 100);
    table.string('card_dob', 20);       // MRZ format YYMMDD stored as string
    table.string('card_expiry', 20);    // MRZ format YYMMDD stored as string
    table.string('card_number', 50);    // 9-digit national ID
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function(knex) {
  await knex.schema.alterTable('identity_verifications', table => {
    table.dropColumn('card_last_name');
    table.dropColumn('card_first_name');
    table.dropColumn('card_dob');
    table.dropColumn('card_expiry');
    table.dropColumn('card_number');
  });
};
