/**
 * jest.config.js — Backend (Node.js / CommonJS)
 * Place this at: backend/jest.config.js
 */

'use strict';

module.exports = {
  // Node environment — no jsdom needed for API tests
  testEnvironment: 'node',

  // Run only backend tests (not frontend)
  roots: ['<rootDir>/tests'],

  // Match .test.js files
  testMatch: ['**/*.test.js'],

  // ── Setup ──────────────────────────────────────────────────────────────
  // Runs once per test file, after the test framework is installed
  setupFilesAfterEnv: ['<rootDir>/tests/helpers/jestSetup.js'],

  // ── Coverage ───────────────────────────────────────────────────────────
  collectCoverageFrom: [
    'src/controllers/**/*.js',
    'src/routes/**/*.js',
    'src/middlewares/**/*.js',
    'src/utils/**/*.js',
    '!src/**/*.worker.js',
    '!src/workers/**',
  ],

  coverageReporters: ['text', 'lcov', 'html'],

  coverageThreshold: {
    global: {
      lines: 45,
      functions: 45,
      branches: 30,
    },
  },

  // ── Timeouts ───────────────────────────────────────────────────────────
  // Integration tests hit a real DB — give them more time
  testTimeout: 30000,

  // ── Reporters ──────────────────────────────────────────────────────────
  verbose: true,

  // ── Module resolution ──────────────────────────────────────────────────
  // No TypeScript — plain CommonJS, no transform needed
  transform: {},

  // Run tests serially (--runInBand) to avoid DB race conditions.
  // Override: jest --runInBand is set in package.json scripts below.
};