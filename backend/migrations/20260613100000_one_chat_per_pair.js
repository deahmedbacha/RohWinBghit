/**
 * One conversation per user pair.
 * Chats used to be keyed (pair, trip_id), so each trip spawned a brand-new
 * chat with the same person and the Messages screen filled with duplicates.
 * This merges every pair's chats into the oldest one (moving all messages)
 * and enforces uniqueness on the pair alone. trip_id remains as "latest
 * trip context" only.
 */
exports.up = async (knex) => {
    // 1. Merge duplicates: oldest chat of each pair becomes canonical
    const dupes = await knex.raw(`
        SELECT LEAST(user1_id, user2_id) AS u1, GREATEST(user1_id, user2_id) AS u2,
               array_agg(id ORDER BY created_at ASC) AS ids
        FROM chats
        GROUP BY 1, 2
        HAVING COUNT(*) > 1
    `);

    for (const row of dupes.rows) {
        const [canonical, ...rest] = row.ids;
        await knex('messages').whereIn('chat_id', rest).update({ chat_id: canonical });

        // refresh last-message snapshot on the canonical chat
        const last = await knex('messages')
            .where({ chat_id: canonical })
            .orderBy('created_at', 'desc')
            .first();
        await knex('chats').where({ id: canonical }).update({
            last_message_id: last?.id || null,
            last_message_at: last?.created_at || null,
            last_message_content: last?.content || null,
            updated_at: new Date(),
        });

        await knex('chats').whereIn('id', rest).del();
    }

    // 2. Uniqueness on the pair alone
    await knex.raw('DROP INDEX IF EXISTS chats_participants_trip_unique');
    await knex.raw(`
        CREATE UNIQUE INDEX chats_participants_unique
        ON chats (LEAST(user1_id, user2_id), GREATEST(user1_id, user2_id))
    `);
};

exports.down = async (knex) => {
    await knex.raw('DROP INDEX IF EXISTS chats_participants_unique');
    await knex.raw(`
        CREATE UNIQUE INDEX chats_participants_trip_unique
        ON chats (LEAST(user1_id, user2_id), GREATEST(user1_id, user2_id), trip_id)
    `);
};
