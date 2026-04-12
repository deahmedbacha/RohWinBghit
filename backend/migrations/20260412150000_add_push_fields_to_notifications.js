/**
 * Migration: Add push notification fields
 *
 * - users: push_platform, fcm_token_updated_at
 * - notifications: push_sent, push_sent_at, push_error, channel
 */

exports.up = async function (knex) {
    // ── users ──────────────────────────────────────────────────────────────
    const hasPushPlatform = await knex.schema.hasColumn('users', 'push_platform');
    if (!hasPushPlatform) {
        await knex.schema.alterTable('users', (t) => {
            t.string('push_platform').nullable()
                .comment('ios | android — set when FCM token is registered');
            t.timestamp('fcm_token_updated_at', { useTz: true }).nullable()
                .comment('Last time the FCM token was refreshed');
        });
    }

    // ── notifications ───────────────────────────────────────────────────────
    const hasPushSent = await knex.schema.hasColumn('notifications', 'push_sent');
    if (!hasPushSent) {
        await knex.schema.alterTable('notifications', (t) => {
            t.boolean('push_sent').defaultTo(false).notNullable()
                .comment('Whether a push notification was successfully sent');
            t.timestamp('push_sent_at', { useTz: true }).nullable();
            t.text('push_error').nullable()
                .comment('FCM error message if push delivery failed');
            t.string('channel').defaultTo('in_app').notNullable()
                .comment('in_app | push | email | all');
        });
    }
};

exports.down = async function (knex) {
    await knex.schema.alterTable('notifications', (t) => {
        t.dropColumn('push_sent');
        t.dropColumn('push_sent_at');
        t.dropColumn('push_error');
        t.dropColumn('channel');
    });

    await knex.schema.alterTable('users', (t) => {
        t.dropColumn('push_platform');
        t.dropColumn('fcm_token_updated_at');
    });
};
