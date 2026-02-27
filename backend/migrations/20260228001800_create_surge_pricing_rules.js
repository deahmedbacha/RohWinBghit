/**
 * Migration: Create `surge_pricing_rules` table
 *
 * Stores admin-defined surge rules (Eid, public holidays, peak hours).
 * A background worker (`surge-worker.js`) also writes dynamic surge
 * multipliers to Redis based on real-time demand/supply ratios.
 *
 * Rules in this table act as the persistent "override" layer — they
 * survive a Redis flush and can be inspected/audited via the Admin API.
 */
exports.up = async function (knex) {
    await knex.schema.createTable('surge_pricing_rules', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

        // Optional: scope rule to a specific wilaya. NULL = applies everywhere.
        table.integer('wilaya_code')
            .nullable()
            .references('code').inTable('wilayas').onDelete('SET NULL');

        table.string('name', 200).notNullable();            // e.g. "Eid Al-Adha 2026"
        table.decimal('multiplier', 4, 2).notNullable();    // e.g. 2.0 = double fare
        table.timestamp('starts_at').notNullable();
        table.timestamp('ends_at').notNullable();
        table.boolean('is_active').defaultTo(true);

        table.timestamps(true, true);

        // Prevent overlapping active rules for the same wilaya
        // (enforced at application layer — complex to do purely in DB)
    });

    await knex.raw('CREATE INDEX idx_surge_active    ON surge_pricing_rules(is_active, starts_at, ends_at)');
    await knex.raw('CREATE INDEX idx_surge_wilaya    ON surge_pricing_rules(wilaya_code) WHERE wilaya_code IS NOT NULL');
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('surge_pricing_rules');
};
