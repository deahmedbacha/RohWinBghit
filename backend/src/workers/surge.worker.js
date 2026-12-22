const { Worker } = require('bullmq');
const { connection } = require('../config/queue');
const { db } = require('../config/database'); // pool shared with the HTTP server
const SurgeService = require('../services/surge.service');

const surgeWorker = new Worker('SurgeQueue', async (job) => {
    if (job.name === 'surge-update') {
        try {
            await SurgeService.recomputeAndCache(db);
        } catch (err) {
            console.error('[SurgeWorker] Logic Error:', err.message);
        }
    }
}, { connection });

surgeWorker.on('failed', (job, err) => {
    console.error(`[SurgeWorker] Job ${job.id} failed:`, err.message);
});

module.exports = { worker: surgeWorker };
