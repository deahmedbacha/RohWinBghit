/**
 * Chat Validators — message content and media are checked again by the model,
 * which the Socket.IO handlers share.
 */
const { z } = require('zod');

const initiateChatSchema = z.object({
    targetUserId: z.string().uuid().optional(),
    tripId: z.string().uuid().nullish(),
});

const sendMessageSchema = z.object({
    content: z.string().nullish(),
    type: z.string().max(20).optional(),
    mediaUrl: z.string().max(2048).nullish(),
    metadata: z.record(z.string(), z.unknown()).nullish(),
});

module.exports = { initiateChatSchema, sendMessageSchema };
