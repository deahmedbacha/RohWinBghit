/**
 * Wallets + Wallet Transactions
 *   - Creates wallets table (1:1 with users)
 *   - Creates wallet_transactions audit log
 *   - Migrates existing users.wallet_balance into wallets
 *   - Drops users.wallet_balance
 */

exports.up = async function (knex) {
    // ── wallets ────────────────────────────────────────────────────────────
    await knex.schema.createTable('wallets', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id')
            .notNullable()
            .unique()
            .references('id').inTable('users').onDelete('CASCADE');
        table.decimal('balance', 10, 2).notNullable().defaultTo(0);
        table.string('currency', 3).notNullable().defaultTo('DZD');
        table.timestamps(true, true);
    });

    // ── wallet_transactions ────────────────────────────────────────────────
    await knex.schema.createTable('wallet_transactions', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('wallet_id')
            .notNullable()
            .references('id').inTable('wallets').onDelete('CASCADE');
        table.enum('type', [
            'recharge_card',
            'recharge_gift',
            'booking_debit',
            'booking_refund',
            'referral_bonus',
            'admin_adjustment',
        ]).notNullable();
        table.decimal('amount', 10, 2).notNullable();        // signed
        table.decimal('balance_after', 10, 2).notNullable();
        table.string('description', 255);
        table.uuid('reference_id');
        table.string('reference_type', 30);
        table.jsonb('metadata').notNullable().defaultTo('{}');
        table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    });

    await knex.raw('CREATE INDEX idx_wallet_tx_wallet_created ON wallet_transactions(wallet_id, created_at DESC)');
    await knex.raw('CREATE INDEX idx_wallet_tx_type ON wallet_transactions(type)');
    await knex.raw('CREATE INDEX idx_wallet_tx_reference ON wallet_transactions(reference_type, reference_id)');

    // ── Migrate existing users.wallet_balance ──────────────────────────────
    const hasColumn = await knex.schema.hasColumn('users', 'wallet_balance');
    if (hasColumn) {
        const users = await knex('users').select('id', 'wallet_balance');
        for (const u of users) {
            const balance = parseFloat(u.wallet_balance || 0);
            const [wallet] = await knex('wallets')
                .insert({
                    user_id: u.id,
                    balance: balance,
                    currency: 'DZD',
                })
                .returning('*');

            if (balance > 0) {
                await knex('wallet_transactions').insert({
                    wallet_id: wallet.id,
                    type: 'admin_adjustment',
                    amount: balance,
                    balance_after: balance,
                    description: 'Migration from legacy users.wallet_balance',
                });
            }
        }

        await knex.schema.alterTable('users', (table) => {
            table.dropColumn('wallet_balance');
        });
    }
};

exports.down = async function (knex) {
    // Re-add wallet_balance and copy back
    const hasColumn = await knex.schema.hasColumn('users', 'wallet_balance');
    if (!hasColumn) {
        await knex.schema.alterTable('users', (table) => {
            table.decimal('wallet_balance', 10, 2).notNullable().defaultTo(0);
        });
        const wallets = await knex('wallets').select('user_id', 'balance');
        for (const w of wallets) {
            await knex('users').where({ id: w.user_id }).update({ wallet_balance: w.balance });
        }
    }

    await knex.schema.dropTableIfExists('wallet_transactions');
    await knex.schema.dropTableIfExists('wallets');
};
