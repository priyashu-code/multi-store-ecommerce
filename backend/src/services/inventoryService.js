const { withTransaction } = require('../db/pool');
const inventoryModel = require('../models/inventoryModel');
const { AppError } = require('../utils/errors');
const { invalidateInventoryCache } = require('./inventoryCacheService');
const { emitInventoryUpdate } = require('../sockets');

/**
 * Sets an absolute quantity for a store+product row. Uses
 * SELECT ... FOR UPDATE + UPDATE inside a transaction so a manual
 * stock adjustment can never race with an in-flight checkout
 * reservation on the same row.
 */
async function setStockQuantity({ storeId, productId, quantity, actingUser }) {
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new AppError('Quantity must be a non-negative integer', 400, 'INVALID_QUANTITY');
  }

  if (actingUser.role === 'store_manager' && actingUser.store_id !== storeId) {
    throw new AppError('You cannot modify another store\'s inventory', 403, 'FORBIDDEN');
  }

  const updated = await withTransaction(async (client) => {
    const row = await inventoryModel.lockInventoryRow(client, storeId, productId);
    if (!row) {
      throw new AppError('Inventory row not found for this store/product', 404, 'INVENTORY_NOT_FOUND');
    }
    if (quantity < row.reserved_quantity) {
      throw new AppError(
        'New quantity cannot be lower than currently reserved stock',
        400,
        'QUANTITY_BELOW_RESERVED'
      );
    }
    const result = await client.query(
      'UPDATE inventory SET quantity = $3 WHERE store_id = $1 AND product_id = $2 RETURNING *',
      [storeId, productId, quantity]
    );
    return result.rows[0];
  });

  await invalidateInventoryCache(storeId, productId);
  emitInventoryUpdate({
    storeId,
    productId,
    quantity: updated.quantity,
    reservedQuantity: updated.reserved_quantity,
    availableQuantity: updated.quantity - updated.reserved_quantity,
  });

  return updated;
}

module.exports = { setStockQuantity };
