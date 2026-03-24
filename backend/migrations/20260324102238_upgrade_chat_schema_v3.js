/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function (knex) {
    // ════════════════════════════════════════
    // UPGRADE CHATS
    // ════════════════════════════════════════
    const hasChatsLastMessageContent = await knex.schema.hasColumn('chats', 'last_message_content');
    if (!hasChatsLastMessageContent) {
        await knex.schema.alterTable('chats', function (table) {
            table.text('last_message_content');
        });
    }

    const hasUsersPresence = await knex.schema.hasColumn('users', 'is_online');
    if (!hasUsersPresence) {
        await knex.schema.alterTable('users', function (table) {
            table.boolean('is_online').defaultTo(false);
            table.timestamp('last_seen_at');
        });
    }

    // ════════════════════════════════════════
    // UPGRADE MESSAGES
    // ════════════════════════════════════════
    const hasMessagesDeliveredAt = await knex.schema.hasColumn('messages', 'delivered_at');
    if (!hasMessagesDeliveredAt) {
        await knex.schema.alterTable('messages', function (table) {
            table.timestamp('delivered_at');
        });
    }

    const hasMessagesMediaUrl = await knex.schema.hasColumn('messages', 'media_url');
    if (!hasMessagesMediaUrl) {
        await knex.schema.alterTable('messages', function (table) {
            table.text('media_url');
            table.integer('duration'); // for voice
            table.float('latitude');   // for location
            table.float('longitude');
            table.uuid('reply_to_id').references('id').inTable('messages').onDelete('SET NULL');
        });
    }

    // ════════════════════════════════════════
    // MESSAGE REACTIONS
    // ════════════════════════════════════════
    const hasReactions = await knex.schema.hasTable('message_reactions');
    if (!hasReactions) {
        await knex.schema.createTable('message_reactions', function (table) {
            table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
            table.uuid('message_id').references('id').inTable('messages').onDelete('CASCADE').notNullable();
            table.uuid('user_id').references('id').inTable('users').onDelete('CASCADE').notNullable();
            table.string('emoji', 10).notNullable();
            table.timestamp('created_at').defaultTo(knex.fn.now());
            table.unique(['message_id', 'user_id']);
        });
    }
};

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('message_reactions');
    await knex.schema.alterTable('messages', function (table) {
        table.dropColumn('reply_to_id');
        table.dropColumn('longitude');
        table.dropColumn('latitude');
        table.dropColumn('duration');
        table.dropColumn('media_url');
        table.dropColumn('delivered_at');
    });
    await knex.schema.alterTable('users', function (table) {
        table.dropColumn('last_seen_at');
        table.dropColumn('is_online');
    });
    await knex.schema.alterTable('chats', function (table) {
        table.dropColumn('last_message_content');
    });
};
