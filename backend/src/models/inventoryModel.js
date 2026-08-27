const { query } = require('../db/pool');

/**
 * Plain (non-locking) read — safe for dashboards, listings, and cache
 * population. Never use this result to decide whether to reserve
 * stock; that MUST go through lockInventoryRow inside a transaction.
 */
async function getInventoryForProduct(productId) {
  const result = await query(
    `SELECT i.*, s.name AS store_name, s.latitude, s.longitude,
            (i.quantity - i.reserved_quantity) AS available_quantity
     FROM inventory i
     JOIN stores s ON s.id = i.store_id
     WHERE i.product_id = $1
     ORDER BY i.store_id`,
    [productId]
  );
  return result.rows;
}

async function getInventoryForStore(storeId, { search } = {}) {
  let sql = `
    SELECT i.*, p.name AS product_name, p.sku, p.price,
           (i.quantity - i.reserved_quantity) AS available_quantity
    FROM inventory i
    JOIN products p ON p.id = i.product_id
    WHERE i.store_id = $1`;
  const params = [storeId];

  if (search) {
    sql += ' AND (p.name ILIKE $2 OR p.sku ILIKE $2)';
    params.push(`%${search}%`);
  }
  sql += ' ORDER BY p.name';

  const result = await query(sql, params);
  return result.rows;
}

async function getInventoryById(id) {
  const result = await query('SELECT * FROM inventory WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function getInventoryRow(storeId, productId) {
  const result = await query(
    'SELECT * FROM inventory WHERE store_id = $1 AND product_id = $2',
    [storeId, productId]
  );
  return result.rows[0] || null;
}

/**
 * CRITICAL — must be called with a client that is inside an open
 * transaction (see db/pool.withTransaction). Acquires a row-level
 * lock via SELECT ... FOR UPDATE so that no other concurrent
 * transaction can read or modify this row until this transaction
 * commits or rolls back.
 */
async function lockInventoryRow(client, storeId, productId) {
  const result = await client.query(
    `SELECT * FROM inventory
     WHERE store_id = $1 AND product_id = $2
     FOR UPDATE`,
    [storeId, productId]
  );
  return result.rows[0] || null;
}

/**
 * Reserves (decrements available) stock by increasing reserved_quantity.
 * Must be called only after lockInventoryRow within the same
 * transaction, and only after re-checking available quantity.
 */
async function reserveStock(client, storeId, productId, amount) {
  const result = await client.query(
    `UPDATE inventory
     SET reserved_quantity = reserved_quantity + $3
     WHERE store_id = $1 AND product_id = $2
     RETURNING *`,
    [storeId, productId, amount]
  );
  return result.rows[0];
}

/**
 * Fulfils a reservation: removes the stock entirely (both quantity and
 * reserved_quantity drop by the same amount), used when an order ships.
 * Kept separate from cancellation logic for clarity.
 */
async function commitReservedStock(client, storeId, productId, amount) {
  const result = await client.query(
    `UPDATE inventory
     SET quantity = quantity - $3,
         reserved_quantity = reserved_quantity - $3
     WHERE store_id = $1 AND product_id = $2
     RETURNING *`,
    [storeId, productId, amount]
  );
  return result.rows[0];
}

/**
 * Releases a reservation without removing stock (e.g. order cancelled
 * before shipment).
 */
async function releaseReservedStock(client, storeId, productId, amount) {
  const result = await client.query(
    `UPDATE inventory
     SET reserved_quantity = reserved_quantity - $3
     WHERE store_id = $1 AND product_id = $2
     RETURNING *`,
    [storeId, productId, amount]
  );
  return result.rows[0];
}

async function setQuantity(storeId, productId, quantity) {
  const result = await query(
    `UPDATE inventory SET quantity = $3
     WHERE store_id = $1 AND product_id = $2
     RETURNING *`,
    [storeId, productId, quantity]
  );
  return result.rows[0] || null;
}

async function upsertInventory(storeId, productId, quantity) {
  const result = await query(
    `INSERT INTO inventory (store_id, product_id, quantity, reserved_quantity)
     VALUES ($1, $2, $3, 0)
     ON CONFLICT (store_id, product_id)
     DO UPDATE SET quantity = EXCLUDED.quantity
     RETURNING *`,
    [storeId, productId, quantity]
  );
  return result.rows[0];
}

async function listAllInventory() {
  const result = await query(
    `SELECT i.*, p.name AS product_name, p.sku, s.name AS store_name,
            (i.quantity - i.reserved_quantity) AS available_quantity
     FROM inventory i
     JOIN products p ON p.id = i.product_id
     JOIN stores s ON s.id = i.store_id
     ORDER BY s.name, p.name`
  );
  return result.rows;
}

module.exports = {
  getInventoryForProduct,
  getInventoryForStore,
  getInventoryById,
  getInventoryRow,
  lockInventoryRow,
  reserveStock,
  commitReservedStock,
  releaseReservedStock,
  setQuantity,
  upsertInventory,
  listAllInventory,
};
