/**
 * Payment Methods
 * Stores encrypted CIB / Edahabia card details.
 */

exports.up = async function (knex) {
    await knex.schema.createTable('payment_methods', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');
        table.enum('type', ['cib', 'edahabia']).notNullable();

        // Encrypted full card number (via EncryptionService)
        table.text('card_number_encrypted').notNullable();
        table.string('card_number_iv', 64).notNullable();
        table.string('card_number_auth_tag', 64).notNullable();
        table.string('card_number_salt', 256).notNullable();

        table.string('last_four', 4).notNullable();
        table.string('cardholder_name', 100).notNullable();
        table.smallint('expiry_month').notNullable();
        table.smallint('expiry_year').notNullable();
        table.boolean('is_default').notNullable().defaultTo(false);

        table.timestamps(true, true);
        table.timestamp('deleted_at');
    });

    await knex.raw('CREATE INDEX idx_payment_methods_user ON payment_methods(user_id) WHERE deleted_at IS NULL');
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('payment_methods');
};
