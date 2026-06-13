/**
 * Screen-photo detection on uploaded ID documents.
 * doc_screen_score: 0..1 (max over recto/verso), doc_screen_warning: true
 * when the AI suspects the card was photographed from a screen — shown as
 * a warning on the admin KYC card, never an automatic rejection.
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('identity_verifications', (t) => {
    t.float('doc_screen_score').nullable();
    t.boolean('doc_screen_warning').notNullable().defaultTo(false);
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('identity_verifications', (t) => {
    t.dropColumn('doc_screen_score');
    t.dropColumn('doc_screen_warning');
  });
};
