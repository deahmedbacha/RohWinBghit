/**
 * Migration: Add metadata column to messages table
 * Supports: audio duration, location lat/lng, image dimensions, etc.
 */
exports.up = async function (knex) {
    // Add metadata column (JSONB) to messages
    const hasMetadata = await knex.schema.hasColumn('messages', 'metadata');
    if (!hasMetadata) {
        await knex.schema.table('messages', (table) => {
            table.jsonb('metadata').nullable().defaultTo(null);
        });
    }
};

exports.down = async function (knex) {
    const hasMetadata = await knex.schema.hasColumn('messages', 'metadata');
    if (hasMetadata) {
        await knex.schema.table('messages', (table) => {
            table.dropColumn('metadata');
        });
    }
};
