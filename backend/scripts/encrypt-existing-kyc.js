/**
 * One-shot migration: encrypt all existing KYC documents at rest.
 * Idempotent — already-encrypted files (KYC1 magic) are skipped.
 *
 * Usage: node scripts/encrypt-existing-kyc.js
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { encryptFileInPlace } = require('../src/utils/secure-file.util');

const DIR = path.join(__dirname, '../uploads/verifications');

(async () => {
    let encrypted = 0, skipped = 0, failed = 0;
    for (const name of fs.readdirSync(DIR)) {
        const p = path.join(DIR, name);
        if (!fs.statSync(p).isFile()) continue;
        try {
            if (await encryptFileInPlace(p)) encrypted++;
            else skipped++;
        } catch (e) {
            failed++;
            console.error(`FAILED ${name}: ${e.message}`);
        }
    }
    console.log(`Done. encrypted=${encrypted} already-encrypted=${skipped} failed=${failed}`);
})();
