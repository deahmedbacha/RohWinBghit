/**
 * Driver-level legal documents (driving licence + vehicle papers) submitted
 * from the driver profile. Files are stored in the PROTECTED uploads dir
 * (never served statically) and streamed back only to the owner or an admin.
 *
 * Lifecycle: pending → approved | rejected. Re-uploading a type replaces the
 * current row and resets it to pending. One current document per (driver, type).
 */
exports.up = async (knex) => {
    await knex.schema.createTable('driver_documents', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        t.uuid('driver_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        t.string('type', 32).notNullable(); // permis_recto | permis_verso | carte_grise | assurance
        t.string('file_url').notNullable();  // /uploads/verifications/<file> (protected)
        t.string('file_name');
        t.string('status', 16).notNullable().defaultTo('pending'); // pending | approved | rejected
        t.text('rejection_reason');
        t.timestamp('uploaded_at').defaultTo(knex.fn.now());
        t.timestamp('reviewed_at');
        t.uuid('reviewed_by').references('id').inTable('users').onDelete('SET NULL');
        t.timestamps(true, true);

        t.unique(['driver_id', 'type']); // one current document per type
        t.index(['driver_id', 'status']);
    });

    await knex.raw(`
        ALTER TABLE driver_documents
        ADD CONSTRAINT driver_documents_type_check
        CHECK (type IN ('permis_recto', 'permis_verso', 'carte_grise', 'assurance'))
    `);
    await knex.raw(`
        ALTER TABLE driver_documents
        ADD CONSTRAINT driver_documents_status_check
        CHECK (status IN ('pending', 'approved', 'rejected'))
    `);
};

exports.down = async (knex) => {
    await knex.schema.dropTableIfExists('driver_documents');
};
