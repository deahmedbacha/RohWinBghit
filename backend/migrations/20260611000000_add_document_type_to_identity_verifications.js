/**
 * Add document_type to identity_verifications.
 * The mobile KYC flow accepts either the Algerian CIN or the biometric
 * driver's license — admins need to know which one they are reviewing.
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('identity_verifications', (t) => {
    t.string('document_type', 20).notNullable().defaultTo('cin');
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('identity_verifications', (t) => {
    t.dropColumn('document_type');
  });
};
