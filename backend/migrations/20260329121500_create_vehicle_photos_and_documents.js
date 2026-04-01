/**
 * Create vehicle_photos and vehicle_documents tables
 */
exports.up = async function (knex) {
    // ── vehicle_photos ──────────────────────────────────────
    const hasPhotos = await knex.schema.hasTable('vehicle_photos');
    if (!hasPhotos) {
        await knex.schema.createTable('vehicle_photos', (table) => {
            table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
            table.uuid('vehicle_id').notNullable().references('id').inTable('vehicles').onDelete('CASCADE');
            table.string('url').notNullable();
            table.string('label').defaultTo('other'); // front, back, interior, other
            table.integer('display_order').defaultTo(0);
            table.timestamp('created_at').defaultTo(knex.fn.now());
        });
    }

    // ── vehicle_documents ───────────────────────────────────
    const hasDocs = await knex.schema.hasTable('vehicle_documents');
    if (!hasDocs) {
        await knex.schema.createTable('vehicle_documents', (table) => {
            table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
            table.uuid('vehicle_id').notNullable().references('id').inTable('vehicles').onDelete('CASCADE');
            table.string('type').notNullable(); // carte_grise, assurance, controle_technique
            table.string('file_url').notNullable();
            table.string('file_name');
            table.enum('status', ['pending', 'approved', 'rejected']).defaultTo('pending');
            table.text('rejection_reason');
            table.timestamp('uploaded_at').defaultTo(knex.fn.now());
            table.timestamp('reviewed_at');
            table.uuid('reviewed_by').references('id').inTable('users');
        });
    }
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('vehicle_documents');
    await knex.schema.dropTableIfExists('vehicle_photos');
};
