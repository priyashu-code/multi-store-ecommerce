const { query } = require('../db/pool');

async function findByEmail(email) {
  const result = await query(
    'SELECT id, name, email, password_hash, role, store_id, created_at FROM users WHERE email = $1',
    [email]
  );
  return result.rows[0] || null;
}

async function findById(id) {
  const result = await query(
    'SELECT id, name, email, role, store_id, created_at FROM users WHERE id = $1',
    [id]
  );
  return result.rows[0] || null;
}

async function createUser({ name, email, passwordHash, role = 'customer', storeId = null }) {
  const result = await query(
    `INSERT INTO users (name, email, password_hash, role, store_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, email, role, store_id, created_at`,
    [name, email, passwordHash, role, storeId]
  );
  return result.rows[0];
}

async function listUsers() {
  const result = await query(
    'SELECT id, name, email, role, store_id, created_at FROM users ORDER BY created_at DESC'
  );
  return result.rows;
}

async function updateUserRole(id, { role, storeId }) {
  const result = await query(
    `UPDATE users SET role = COALESCE($2, role), store_id = $3 WHERE id = $1
     RETURNING id, name, email, role, store_id, created_at`,
    [id, role, storeId]
  );
  return result.rows[0] || null;
}

module.exports = { findByEmail, findById, createUser, listUsers, updateUserRole };
