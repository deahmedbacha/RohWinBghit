/**
 * Add passenger-specific document fields to users table
 */
exports.up = async function (knex) {
    const hasIdentityDoc = await knex.schema.hasColumn('users', 'identity_doc_url');
    if (!hasIdentityDoc) {
        return knex.schema.table('users', table => {
            table.string('identity_doc_url');            // Carte Nationale d'Identité (CNI)
            table.string('medical_cert_url');            // Attestation médicale / Groupe sanguin
            table.string('portrait_photo_url');          // Photo portrait récente
        });
    }
};

exports.down = function (knex) {
    return knex.schema.table('users', table => {
        table.dropColumns([
            'identity_doc_url',
            'medical_cert_url',
            'portrait_photo_url',
        ]);
    });
};
