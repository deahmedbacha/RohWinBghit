/**
 * Security hardening
 *
 *  - otp_verifications.attempts     → brute-force lockout
 *  - earnings(ride_id) unique       → a ride can never be paid out twice
 *  - bookings / transport_bookings  → a trip or schedule that was sold can no
 *                                     longer be deleted (ON DELETE RESTRICT)
 *  - transport_bookings.commission_amount → platform commission, kept out of
 *                                     the customer's wallet ledger
 *  - trip_requests.status default   → matches trip_requests_status_check
 */

async function setForeignKey(knex, { table, column, target, onDelete }) {
    const constraint = `${table}_${column}_foreign`;
    await knex.raw('ALTER TABLE ?? DROP CONSTRAINT IF EXISTS ??', [table, constraint]);
    await knex.raw(
        `ALTER TABLE ?? ADD CONSTRAINT ?? FOREIGN KEY (??) REFERENCES ??(id) ON DELETE ${onDelete}`,
        [table, constraint, column, target],
    );
}

exports.up = async function (knex) {
    // ── OTP attempts ───────────────────────────────────────────────────
    if (!(await knex.schema.hasColumn('otp_verifications', 'attempts'))) {
        await knex.schema.alterTable('otp_verifications', (t) => {
            t.integer('attempts').notNullable().defaultTo(0);
        });
    }

    // ── One earnings row per ride ──────────────────────────────────────
    // The oldest row is kept. Removed duplicates are money records, so they are
    // copied to an archive table first (created only when there are some).
    const duplicates = `
        SELECT id FROM (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY ride_id ORDER BY earned_at, created_at, id) AS rn
            FROM earnings WHERE ride_id IS NOT NULL
        ) ranked WHERE rn > 1`;
    const { rows } = await knex.raw(duplicates);
    if (rows.length > 0) {
        await knex.raw('CREATE TABLE IF NOT EXISTS earnings_duplicates_archive (LIKE earnings)');
        await knex.raw(`INSERT INTO earnings_duplicates_archive SELECT * FROM earnings WHERE id IN (${duplicates})`);
        await knex.raw(`DELETE FROM earnings WHERE id IN (${duplicates})`);
        console.log(`[migration] ${rows.length} duplicate earnings moved to earnings_duplicates_archive`);
    }
    // Not a partial index: NULLs never collide, and ON CONFLICT (ride_id) needs a full one
    await knex.raw('CREATE UNIQUE INDEX IF NOT EXISTS uniq_earnings_ride_id ON earnings(ride_id)');

    // ── Sold trips / schedules cannot be deleted ───────────────────────
    await setForeignKey(knex, { table: 'bookings', column: 'trip_id', target: 'trips', onDelete: 'RESTRICT' });
    await setForeignKey(knex, { table: 'transport_bookings', column: 'schedule_id', target: 'transport_schedules', onDelete: 'RESTRICT' });

    // ── Transport commission ───────────────────────────────────────────
    if (!(await knex.schema.hasColumn('transport_bookings', 'commission_amount'))) {
        await knex.schema.alterTable('transport_bookings', (t) => {
            t.decimal('commission_amount', 10, 2).notNullable().defaultTo(0);
        });
        // Only wallet bookings were actually paid through the platform
        await knex.raw("UPDATE transport_bookings SET commission_amount = ROUND(total_price * 0.12) WHERE payment_method = 'wallet'");
    }

    // ── Trip requests ──────────────────────────────────────────────────
    await knex.raw("ALTER TABLE trip_requests ALTER COLUMN status SET DEFAULT 'pending'");
};

exports.down = async function (knex) {
    await knex.raw("ALTER TABLE trip_requests ALTER COLUMN status SET DEFAULT 'open'");
    await knex.schema.alterTable('transport_bookings', (t) => t.dropColumn('commission_amount'));
    await setForeignKey(knex, { table: 'transport_bookings', column: 'schedule_id', target: 'transport_schedules', onDelete: 'CASCADE' });
    await setForeignKey(knex, { table: 'bookings', column: 'trip_id', target: 'trips', onDelete: 'CASCADE' });
    await knex.raw('DROP INDEX IF EXISTS uniq_earnings_ride_id');
    await knex.schema.alterTable('otp_verifications', (t) => t.dropColumn('attempts'));
    // earnings_duplicates_archive is left in place on purpose (financial records)
};
