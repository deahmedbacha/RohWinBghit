/**
 * Add profile columns to users
 *   - bio, language, theme, notifications_enabled
 *   - referral_code, referred_by
 *   - last_logout_all_at (for JWT-wide invalidation)
 *
 * Also backfills a unique referral_code for every existing user.
 */

const crypto = require('crypto');

const REFERRAL_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // unambiguous alphabet
const REFERRAL_LEN = 8;

function genReferralCode() {
    const bytes = crypto.randomBytes(REFERRAL_LEN);
    let out = '';
    for (let i = 0; i < REFERRAL_LEN; i++) {
        out += REFERRAL_CHARS[bytes[i] % REFERRAL_CHARS.length];
    }
    return out;
}

exports.up = async function (knex) {
    await knex.schema.alterTable('users', (table) => {
        table.text('bio');
        table.string('language', 5).notNullable().defaultTo('fr');
        table.string('theme', 10).notNullable().defaultTo('light');
        table.boolean('notifications_enabled').notNullable().defaultTo(true);
        table.string('referral_code', 12).unique();
        table.uuid('referred_by').references('id').inTable('users').onDelete('SET NULL');
        table.timestamp('last_logout_all_at');
    });

    await knex.raw('CREATE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code)');
    await knex.raw('CREATE INDEX IF NOT EXISTS idx_users_referred_by   ON users(referred_by)');

    // Backfill referral_code for existing users
    const users = await knex('users').select('id').whereNull('referral_code');
    for (const u of users) {
        let attempts = 0;
        while (attempts < 10) {
            const code = genReferralCode();
            try {
                await knex('users').where({ id: u.id }).update({ referral_code: code });
                break;
            } catch (err) {
                if (err.code === '23505') {
                    attempts++;
                    continue;
                }
                throw err;
            }
        }
        if (attempts >= 10) {
            throw new Error(`Failed to generate unique referral_code for user ${u.id}`);
        }
    }
};

exports.down = async function (knex) {
    await knex.raw('DROP INDEX IF EXISTS idx_users_referral_code');
    await knex.raw('DROP INDEX IF EXISTS idx_users_referred_by');
    await knex.schema.alterTable('users', (table) => {
        table.dropColumn('bio');
        table.dropColumn('language');
        table.dropColumn('theme');
        table.dropColumn('notifications_enabled');
        table.dropColumn('referred_by');
        table.dropColumn('referral_code');
        table.dropColumn('last_logout_all_at');
    });
};
