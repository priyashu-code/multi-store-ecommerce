// Shared helpers for integration/concurrency tests.
const { Pool } = require('pg');

function makePool() {
  return new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://commerce_user:change_me_in_production@localhost:5432/multi_store_commerce',
  });
}

module.exports = { makePool };
