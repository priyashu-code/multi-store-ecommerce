const { query } = require('../db/pool');

async function listStores() {
  const result = await query('SELECT * FROM stores ORDER BY id');
  return result.rows;
}

async function getStoreById(id) {
  const result = await query('SELECT * FROM stores WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function createStore({ name, address, latitude, longitude }) {
  const result = await query(
    `INSERT INTO stores (name, address, latitude, longitude)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [name, address, latitude, longitude]
  );
  return result.rows[0];
}

async function updateStore(id, { name, address, latitude, longitude }) {
  const result = await query(
    `UPDATE stores SET
       name = COALESCE($2, name),
       address = COALESCE($3, address),
       latitude = COALESCE($4, latitude),
       longitude = COALESCE($5, longitude)
     WHERE id = $1
     RETURNING *`,
    [id, name, address, latitude, longitude]
  );
  return result.rows[0] || null;
}

async function deleteStore(id) {
  const result = await query('DELETE FROM stores WHERE id = $1 RETURNING id', [id]);
  return result.rows[0] || null;
}

module.exports = { listStores, getStoreById, createStore, updateStore, deleteStore };
