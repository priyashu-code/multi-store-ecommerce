const { withTransaction } = require('../db/pool');
const orderModel = require('../models/orderModel');
const inventoryModel = require('../models/inventoryModel');
const { AppError } = require('../utils/errors');
const { invalidateInventoryCache } = require('./inventoryCacheService');
const { emitInventoryUpdate, emitOrderUpdate } = require('../sockets');

/**
 * Updates an order's status and applies the corresponding inventory
 * side-effect, all inside one transaction:
 *   PLACED -> SHIPPED    : stock physically leaves the store — the
 *                          reservation is "committed" (quantity and
 *                          reserved_quantity both decrease).
 *   SHIPPED -> DELIVERED : no inventory effect.
 *   PLACED -> CANCELLED  : reservation is released back to the
 *                          available pool (reserved_quantity decreases,
 *                          quantity is untouched).
 */
async function updateOrderStatus({ orderId, newStatus, actingUser }) {
  const order = await orderModel.getOrderById(orderId);
  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }

  if (actingUser.role === 'store_manager' && actingUser.store_id !== order.store_id) {
    throw new AppError('You cannot manage orders for another store', 403, 'FORBIDDEN');
  }

  const changedRows = [];

  const result = await withTransaction(async (client) => {
    const current = await client.query('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    const currentStatus = current.rows[0].status;
    const allowed = orderModel.VALID_TRANSITIONS[currentStatus] || [];

    if (!allowed.includes(newStatus)) {
      throw new AppError(
        `Cannot transition order from ${currentStatus} to ${newStatus}`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const itemsResult = await client.query(
      'SELECT product_id, quantity FROM order_items WHERE order_id = $1',
      [orderId]
    );

    if (newStatus === 'SHIPPED') {
      for (const item of itemsResult.rows) {
        await inventoryModel.lockInventoryRow(client, order.store_id, item.product_id);
        const updated = await inventoryModel.commitReservedStock(
          client,
          order.store_id,
          item.product_id,
          item.quantity
        );
        changedRows.push(updated);
      }
    } else if (newStatus === 'CANCELLED') {
      for (const item of itemsResult.rows) {
        await inventoryModel.lockInventoryRow(client, order.store_id, item.product_id);
        const updated = await inventoryModel.releaseReservedStock(
          client,
          order.store_id,
          item.product_id,
          item.quantity
        );
        changedRows.push(updated);
      }
    }

    const updateResult = await client.query(
      'UPDATE orders SET status = $2 WHERE id = $1 RETURNING *',
      [orderId, newStatus]
    );
    return updateResult.rows[0];
  });

  for (const row of changedRows) {
    await invalidateInventoryCache(row.store_id, row.product_id);
    emitInventoryUpdate({
      storeId: row.store_id,
      productId: row.product_id,
      quantity: row.quantity,
      reservedQuantity: row.reserved_quantity,
      availableQuantity: row.quantity - row.reserved_quantity,
    });
  }

  emitOrderUpdate({ storeId: result.store_id, order: result });

  return result;
}

module.exports = { updateOrderStatus };
