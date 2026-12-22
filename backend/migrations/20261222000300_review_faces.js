exports.up = async knex => {
    await knex.schema.alterTable('face_embeddings', table => {
        table.uuid('verification_id').references('id').inTable('identity_verifications').onDelete('CASCADE');
    });
    await knex.schema.alterTable('identity_verifications', table => {
        table.timestamp('video_submitted_at');
        table.index(['user_id', 'video_submitted_at']);
    });
    await knex('identity_verifications').whereNotNull('video_url').update({ video_submitted_at: knex.ref('created_at') });
};

exports.down = async knex => {
    await knex.schema.alterTable('identity_verifications', table => table.dropColumn('video_submitted_at'));
    await knex.schema.alterTable('face_embeddings', table => table.dropColumn('verification_id'));
};
