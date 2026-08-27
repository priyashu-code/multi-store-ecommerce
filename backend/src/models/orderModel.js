const { query } = require('../db/pool');

const VALID_TRANSITIONS = {
  PLACED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

/** Must be called within an open transaction (client from withTransaction). */
async function createOrder(client, { userId, storeId, totalAmount, shippingAddress, shippingLat, shippingLng }) {
  const result = await client.query(
    `INSERT INTO orders (user_id, store_id, status, total_amount, shipping_address, shipping_latitude, shipping_longitude)
     VALUES ($1, $2, 'PLACED', $3, $4, $5, $6)
     RETURNING *`,
    [userId, storeId, totalAmount, shippingAddress, shippingLat, shippingLng]
  );
  return result.rows[0];
}

async function createOrderItem(client, { orderId, productId, quantity, unitPrice }) {
  const result = await client.query(
    `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [orderId, productId, quantity, unitPrice]
  );
  return result.rows[0];
}

async function getOrdersForUser(userId) {
  const result = await query(
    `SELECT o.*, s.name AS store_name FROM orders o
     JOIN stores s ON s.id = o.store_id
     WHERE o.user_id = $1 ORDER BY o.created_at DESC`,
    [userId]
  );
  return result.rows;
}

async function getOrdersForStore(storeId) {
  const result = await query(
    `SELECT o.*, u.name AS customer_name FROM orders o
     JOIN users u ON u.id = o.user_id
     WHERE o.store_id = $1 ORDER BY o.created_at DESC`,
    [storeId]
  );
  return result.rows;
}

async function getAllOrders() {
  const result = await query(
    `SELECT o.*, u.name AS customer_name, s.name AS store_name FROM orders o
     JOIN users u ON u.id = o.user_id
     JOIN stores s ON s.id = o.store_id
     ORDER BY o.created_at DESC`
  );
  return result.rows;
}

async function getOrderById(orderId) {
  const orderResult = await query(
    `SELECT o.*, s.name AS store_name FROM orders o
     JOIN stores s ON s.id = o.store_id
     WHERE o.id = $1`,
    [orderId]
  );
  const order = orderResult.rows[0];
  if (!order) return null;

  const itemsResult = await query(
    `SELECT oi.*, p.name AS product_name, p.sku FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = $1`,
    [orderId]
  );
  order.items = itemsResult.rows;
  return order;
}

async function updateOrderStatus(orderId, newStatus) {
  const current = await query('SELECT status FROM orders WHERE id = $1', [orderId]);
  if (!current.rows[0]) return { error: 'NOT_FOUND' };

  const currentStatus = current.rows[0].status;
  const allowed = VALID_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(newStatus)) {
    return { error: 'INVALID_TRANSITION', currentStatus };
  }

  const result = await query(
    'UPDATE orders SET status = $2 WHERE id = $1 RETURNING *',
    [orderId, newStatus]
  );
  return { order: result.rows[0] };
}

module.exports = {
  createOrder,
  createOrderItem,
  getOrdersForUser,
  getOrdersForStore,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  VALID_TRANSITIONS,
};
