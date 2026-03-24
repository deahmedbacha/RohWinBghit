/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function (knex) {
    // Drop existing tables to enforce the new schema logic and wipe bad history
    await knex.schema.dropTableIfExists('messages');
    await knex.schema.dropTableIfExists('chats');

    const hasChats = await knex.schema.hasTable('chats');
    const hasMessages = await knex.schema.hasTable('messages');

    // =========================
    // CHAT TABLE
    // =========================
    if (!hasChats) {
        await knex.schema.createTable('chats', function (table) {
            table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

            table.uuid('user1_id')
                .references('id')
                .inTable('users')
                .onDelete('CASCADE')
                .notNullable();

            table.uuid('user2_id')
                .references('id')
                .inTable('users')
                .onDelete('CASCADE')
                .notNullable();

            table.uuid('trip_id') // 🔥 IMPORTANT
                .references('id')
                .inTable('trips')
                .onDelete('CASCADE');

            table.uuid('last_message_id');
            table.timestamp('last_message_at');

            table.timestamps(true, true);

            // 🔥 INDEXES
            table.index(['user1_id']);
            table.index(['user2_id']);
            table.index(['trip_id']);
        });

        // 🔥 ENSURE ORDER (A,B) == (B,A) natively in Postgres
        await knex.raw(`
            CREATE UNIQUE INDEX chats_participants_trip_unique 
            ON chats (
                LEAST(user1_id, user2_id), 
                GREATEST(user1_id, user2_id), 
                trip_id
            );
        `);
    }

    // =========================
    // MESSAGES TABLE
    // =========================
    if (!hasMessages) {
        await knex.schema.createTable('messages', function (table) {
            table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

            table.uuid('chat_id')
                .references('id')
                .inTable('chats')
                .onDelete('CASCADE')
                .notNullable();

            table.uuid('sender_id')
                .references('id')
                .inTable('users')
                .onDelete('CASCADE')
                .notNullable();

            table.text('content').notNullable();

            table.string('type').defaultTo('text'); 
            // text | image | location | system

            table.timestamp('read_at');

            table.timestamps(true, true);

            // 🔥 PERFORMANCE INDEXES
            table.index(['chat_id', 'created_at']);
            table.index(['sender_id']);
        });
    }
};

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function (knex) {
    await knex.schema.dropTableIfExists('messages');
    await knex.schema.dropTableIfExists('chats');
};
