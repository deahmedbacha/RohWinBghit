/**
 * Public live-tracking share link: unguessable token minted when the trip
 * starts. Kept after completion so shared links show "Bien arrivé ✓".
 */
exports.up = async (knex) => {
    await knex.schema.alterTable('trips', (t) => {
        t.string('tracking_token', 64).nullable().unique().index();
    });
};

exports.down = async (knex) => {
    await knex.schema.alterTable('trips', (t) => {
        t.dropColumn('tracking_token');
    });
};
