/**
 * Create face_embeddings table for storing 512-dim InsightFace embeddings.
 * Stored as bytea (2048 bytes = 512 × float32).
 */
exports.up = async function (knex) {
    await knex.schema.createTable('face_embeddings', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        table.specificType('embedding', 'bytea').notNullable();
        table.string('source', 20).defaultTo('selfie'); // 'selfie', 'cin', 'video'
        table.float('quality_score');
        table.timestamps(true, true);
        table.index('user_id');
    });
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('face_embeddings');
};
