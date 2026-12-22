/**
 * Track whether an account was ever identity-verified.
 *
 * `first_verified_at` is set once on the first identity approval and never
 * cleared (including on reject, reset, or become-driver) so previously verified
 * accounts cannot bypass manual review or unlock their identity fields.
 */

exports.up = async function (knex) {
    if (!(await knex.schema.hasColumn('users', 'first_verified_at'))) {
        await knex.schema.alterTable('users', (t) => {
            t.timestamp('first_verified_at').nullable();
        });
    }

    await knex.raw(`
        UPDATE users u
        SET first_verified_at = COALESCE(
            u.first_verified_at,
            u.identity_verified_at,
            (
                SELECT MIN(COALESCE(iv.reviewed_at, iv.processed_at, iv.updated_at, iv.created_at))
                FROM identity_verifications iv
                WHERE iv.user_id = u.id AND iv.status = 'verified'
            ),
            u.updated_at,
            u.created_at,
            NOW()
        )
        WHERE u.first_verified_at IS NULL
          AND (
            u.identity_status = 'verified'
            OR u.identity_verified_at IS NOT NULL
            OR EXISTS (
                SELECT 1
                FROM identity_verifications iv
                WHERE iv.user_id = u.id AND iv.status = 'verified'
            )
          )
    `);
};

exports.down = async function (knex) {
    if (await knex.schema.hasColumn('users', 'first_verified_at')) {
        await knex.schema.alterTable('users', (t) => {
            t.dropColumn('first_verified_at');
        });
    }
};
