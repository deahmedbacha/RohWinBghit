/**
 * Database Configuration
 * Knex.js configuration for PostgreSQL
 */
const path = require('path');

// Certificates are verified unless a managed host (Railway, Render) needs the opt-out
const tls = { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' };

const config = {
  development: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'rohwinbghit',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      ssl: process.env.DB_SSL === 'true' ? tls : false
    },
    pool: {
      min: 2,
      max: 10,
      acquireTimeoutMillis: 10000,
      createTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    },
    migrations: {
      directory: path.join(__dirname, '../../migrations'),
      tableName: 'knex_migrations'
    },
    seeds: {
      directory: path.join(__dirname, '../../seeds')
    },
    // SQL (with bindings, i.e. personal data) is only traced on explicit request
    debug: process.env.DB_DEBUG === 'true'
  },

  production: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      // Off only on request, for a database on the same private network (docker-compose.yml)
      ssl: process.env.DB_SSL === 'false' ? false : tls
    },
    pool: {
      min: 2,
      max: 20,
      acquireTimeoutMillis: 10000,
      createTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    },
    migrations: {
      directory: path.join(__dirname, '../../migrations'),
      tableName: 'knex_migrations'
    },
    seeds: {
      directory: path.join(__dirname, '../../seeds')
    },
    debug: process.env.DB_DEBUG === 'true'
  },

  test: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || process.env.DB_TEST_NAME || 'rohwinbghit_test',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
    },
    pool: {
      min: 1,
      max: 5,
      acquireTimeoutMillis: 10000,
      createTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    },
    migrations: {
      directory: path.join(__dirname, '../../migrations'),
      tableName: 'knex_migrations'
    },
    seeds: {
      directory: path.join(__dirname, '../../seeds')
    }
  }
};

const activeConfig = config[process.env.NODE_ENV || 'development'];

// Shared pool
// One lazily-created Knex instance for the whole process (HTTP server, auth
// middleware, workers). The helpers are non-enumerable so this module can still
// be passed straight to knex() / the Knex CLI as a plain configuration object.
let sharedDb = null;

function getDb() {
  if (!sharedDb) sharedDb = require('knex')(activeConfig);
  return sharedDb;
}

async function closeDb() {
  if (!sharedDb) return;
  const instance = sharedDb;
  sharedDb = null;
  await instance.destroy();
}

Object.defineProperties(activeConfig, {
  db: { get: getDb, enumerable: false },
  closeDb: { value: closeDb, enumerable: false },
});

module.exports = activeConfig;
