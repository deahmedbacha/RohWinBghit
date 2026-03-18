/**
 * Migration: Create `ratings` table
 *
 * Bidirectional — both passenger→driver and driver→passenger ratings
 * live in the same table. Exactly one rating per direction per ride
 * is enforced by the unique_ride_reviewer constraint.
 *
 * rating_avg and rating_count on `users` are updated atomically
 * after each insert by the RatingsController.
 */
exports.up = async function (knex) {
    await knex.schema.createTable('ratings', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

        table.uuid('ride_id')
            .notNullable()
            .references('id').inTable('rides').onDelete('CASCADE');

        table.uuid('reviewer_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');

        table.uuid('reviewee_id')
            .notNullable()
            .references('id').inTable('users').onDelete('CASCADE');

        table.smallint('score').notNullable();    // 1-5
        table.text('comment').nullable();         // ≤ 500 chars (validated in app)

        table.timestamps(true, true);

        // One rating per direction per ride (prevents duplicate submissions)
        table.unique(['ride_id', 'reviewer_id'], { indexName: 'unique_ride_reviewer' });
    });

    await knex.raw('CREATE INDEX idx_ratings_reviewee ON ratings(reviewee_id)');
    await knex.raw('CREATE INDEX idx_ratings_ride     ON ratings(ride_id)');
};

exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('ratings');
};
