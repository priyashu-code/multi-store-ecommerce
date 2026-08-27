const { query } = require('../db/pool');

async function getOrCreateCart(userId) {
  const existing = await query('SELECT * FROM carts WHERE user_id = $1', [userId]);
  if (existing.rows[0]) return existing.rows[0];

  const created = await query(
    'INSERT INTO carts (user_id) VALUES ($1) RETURNING *',
    [userId]
  );
  return created.rows[0];
}

async function getCartItems(cartId) {
  const result = await query(
    `SELECT ci.id, ci.product_id, ci.quantity, p.name, p.price, p.image_url, p.sku
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.cart_id = $1
     ORDER BY ci.created_at`,
    [cartId]
  );
  return result.rows;
}

async function addOrUpdateItem(cartId, productId, quantity) {
  const result = await query(
    `INSERT INTO cart_items (cart_id, product_id, quantity)
     VALUES ($1, $2, $3)
     ON CONFLICT (cart_id, product_id)
     DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity, updated_at = now()
     RETURNING *`,
    [cartId, productId, quantity]
  );
  return result.rows[0];
}

async function updateItemQuantity(cartItemId, cartId, quantity) {
  const result = await query(
    `UPDATE cart_items SET quantity = $3, updated_at = now()
     WHERE id = $1 AND cart_id = $2
     RETURNING *`,
    [cartItemId, cartId, quantity]
  );
  return result.rows[0] || null;
}

async function removeItem(cartItemId, cartId) {
  const result = await query(
    'DELETE FROM cart_items WHERE id = $1 AND cart_id = $2 RETURNING id',
    [cartItemId, cartId]
  );
  return result.rows[0] || null;
}

async function clearCart(cartId, client = null) {
  const executor = client || { query };
  await executor.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
}

module.exports = {
  getOrCreateCart,
  getCartItems,
  addOrUpdateItem,
  updateItemQuantity,
  removeItem,
  clearCart,
};
