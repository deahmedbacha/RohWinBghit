/**
 * Database Configuration
 * Knex.js configuration for PostgreSQL
 */
const path = require('path');

const config = {
  development: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'rohwinbghit',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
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
    debug: process.env.NODE_ENV === 'development'
  },

  production: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'false'
        ? { rejectUnauthorized: false }  // explicit opt-out for managed DBs (Railway, Render)
        : { rejectUnauthorized: true }   // default: verify certificates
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
    debug: false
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

module.exports = config[process.env.NODE_ENV || 'development'];
