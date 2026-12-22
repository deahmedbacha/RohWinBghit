/**
 * Notification Validators
 */
const { z } = require('zod');

const pushTokenSchema = z.object({
    token: z.string().max(255).optional(), // users.fcm_token is a varchar(255)
    platform: z.string().max(20).nullish(),
});

module.exports = { pushTokenSchema };
