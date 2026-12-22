const { Worker } = require('bullmq');
const { connection } = require('../config/queue');
const { db } = require('../config/database'); // pool shared with the HTTP server
const SurgeService = require('../services/surge.service');
const logger = require('../config/logger');

const surgeWorker = new Worker('SurgeQueue', async (job) => {
    if (job.name === 'surge-update') {
        try {
            await SurgeService.recomputeAndCache(db);
        } catch (err) {
            logger.error('[SurgeWorker] Logic Error', { error: err.message });
        }
    }
}, { connection });

surgeWorker.on('failed', (job, err) => {
    logger.error(`[SurgeWorker] Job ${job.id} failed`, { error: err.message });
});

module.exports = { worker: surgeWorker };
