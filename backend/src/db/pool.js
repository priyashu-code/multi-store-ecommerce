const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  // eslint-disable-next-line no-console
  console.error('[db] Unexpected error on idle PostgreSQL client', err);
});

/**
 * Run `fn` inside a single PostgreSQL transaction using a dedicated
 * client checked out from the pool. `fn` receives the client so it can
 * issue queries (including SELECT ... FOR UPDATE) within the same
 * transaction/session. Commits on success, rolls back on any thrown
 * error, and always releases the client back to the pool.
 */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      // eslint-disable-next-line no-console
      console.error('[db] Rollback failed', rollbackErr);
    }
    throw err;
  } finally {
    client.release();
  }
}

async function query(text, params) {
  return pool.query(text, params);
}

module.exports = { pool, query, withTransaction };
