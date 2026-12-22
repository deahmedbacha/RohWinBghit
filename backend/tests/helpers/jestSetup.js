// Fichier jestSetup.js
// À remplir pour le setup Jest global
/**
 * jestSetup.js
 * Global setup that runs once per test file (setupFilesAfterFramework).
 * Place at: backend/tests/helpers/jestSetup.js
 */

'use strict';

// ── Environment ────────────────────────────────────────────────────────────
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-rohwinbghit';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-rohwinbghit';
process.env.JWT_EXPIRES_IN = '15m';
process.env.API_PREFIX = '/api';
process.env.ENCRYPTION_KEY = 'test-encryption-key-must-be-32-chars!!';

// ── Suppress noisy console output in tests ─────────────────────────────────
// Comment these out if you need to debug a specific test.
global.console.log = jest.fn();
global.console.info = jest.fn();
// Keep console.error — useful for debugging test failures
// global.console.error = jest.fn();

afterAll(async () => {
  const dbConfig = require('../../src/config/database');
  if (dbConfig.closeDb) {
    await dbConfig.closeDb();
  }
});