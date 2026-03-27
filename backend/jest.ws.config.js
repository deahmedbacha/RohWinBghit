/**
 * jest.ws.config.js
 * Config Jest dédié aux tests WebSocket — séparé du jest.config.js principal
 * pour éviter que les mocks socket.io contaminent les tests REST.
 *
 * Usage: jest --config jest.ws.config.js --runInBand
 */

'use strict';

module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/websockets.test.js'],
  testTimeout: 30_000,
  verbose: true,
  transform: {},

  // Chaque fichier de test a ses propres mocks isolés
  resetMocks: false,
  restoreMocks: false,

  collectCoverageFrom: [
    'src/services/matching.service.js',
  ],
};