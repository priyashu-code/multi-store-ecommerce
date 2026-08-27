const { withTransaction } = require('../db/pool');
const cartModel = require('../models/cartModel');
const storeModel = require('../models/storeModel');
const inventoryModel = require('../models/inventoryModel');
const orderModel = require('../models/orderModel');
const { haversineDistanceKm } = require('../utils/distance');
const { AppError } = require('../utils/errors');
const { invalidateInventoryCache } = require('./inventoryCacheService');
const { emitInventoryUpdate } = require('../sockets');

/**
 * Concurrency-safe, nearest-store transactional checkout.
 *
 * Algorithm (see README "Checkout flow" for the full write-up):
 *   1. Load the customer's cart (read-only, outside the transaction —
 *      quantities are re-validated against locked rows below, so a
 *      stale read here cannot cause overselling).
 *   2. Compute the Haversine distance from the shipping location to
 *      every store and sort candidates nearest-first.
 *   3. Open a single PostgreSQL transaction. For each candidate store,
 *      in distance order:
 *        a. Lock every inventory row this order needs, in ascending
 *           product_id order (a fixed lock order across all callers
 *           prevents lock-ordering deadlocks), using
 *           `SELECT ... FOR UPDATE`.
 *        b. Re-check available_quantity = quantity - reserved_quantity
 *           against the locked, up-to-date row — never against the
 *           value read in step 1.
 *        c. If every item is available at this store, reserve all of
 *           them, create the order + order_items, clear the cart, and
 *           stop.
 *        d. If not, move on to the next-nearest candidate store. The
 *           rows already locked stay locked only until this same
 *           transaction commits/rolls back; they are not reserved, so
 *           no stock is held against a store we ultimately don't use.
 *   4. If no store can fully satisfy the cart, throw — the whole
 *      transaction rolls back and no partial reservation is left
 *      behind.
 *   5. After a successful commit, invalidate the Redis cache and emit
 *      `inventory:updated` for every row that changed.
 */
async function checkout({ userId, shippingAddress, shippingLat, shippingLng }) {
  if (typeof shippingLat !== 'number' || typeof shippingLng !== 'number') {
    throw new AppError('A valid shipping latitude/longitude is required', 400, 'INVALID_SHIPPING_LOCATION');
  }

  const cart = await cartModel.getOrCreateCart(userId);
  const items = await cartModel.getCartItems(cart.id);

  if (!items.length) {
    throw new AppError('Cart is empty', 400, 'EMPTY_CART');
  }

  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new AppError(`Invalid quantity for product ${item.product_id}`, 400, 'INVALID_QUANTITY');
    }
  }

  const stores = await storeModel.listStores();
  if (!stores.length) {
    throw new AppError('No stores are configured', 409, 'NO_STORES_AVAILABLE');
  }

  const candidateStores = stores
    .map((s) => ({
      ...s,
      distanceKm: haversineDistanceKm(shippingLat, shippingLng, s.latitude, s.longitude),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  // Fixed lock ordering across every transaction to avoid deadlocks
  // when two concurrent checkouts both attempt the same store.
  const sortedProductIds = [...items].map((i) => i.product_id).sort((a, b) => a - b);

  const changedInventoryRows = [];

  const orderResult = await withTransaction(async (client) => {
    for (const store of candidateStores) {
      let sufficientForThisStore = true;

      for (const productId of sortedProductIds) {
        const row = await inventoryModel.lockInventoryRow(client, store.id, productId);
        const requested = items.find((i) => i.product_id === productId).quantity;

        if (!row) {
          sufficientForThisStore = false;
          break;
        }

        const availableQuantity = row.quantity - row.reserved_quantity;
        if (availableQuantity < requested) {
          sufficientForThisStore = false;
          break;
        }
      }

      if (!sufficientForThisStore) {
        continue; // try the next-nearest store; locks release at commit/rollback
      }

      // This store can satisfy the entire cart. Reserve everything.
      const totalAmount = items.reduce(
        (sum, i) => sum + Number(i.price) * i.quantity,
        0
      );

      const order = await orderModel.createOrder(client, {
        userId,
        storeId: store.id,
        totalAmount,
        shippingAddress,
        shippingLat,
        shippingLng,
      });

      for (const item of items) {
        await orderModel.createOrderItem(client, {
          orderId: order.id,
          productId: item.product_id,
          quantity: item.quantity,
          unitPrice: item.price,
        });

        const updatedRow = await inventoryModel.reserveStock(
          client,
          store.id,
          item.product_id,
          item.quantity
        );
        changedInventoryRows.push(updatedRow);
      }

      await cartModel.clearCart(cart.id, client);

      return { order, store, items };
    }

    throw new AppError(
      'No store currently has sufficient inventory for this order',
      409,
      'INSUFFICIENT_INVENTORY'
    );
  });

  // Post-commit side effects: cache invalidation + real-time broadcast.
  // These happen only after the transaction has definitely committed.
  for (const row of changedInventoryRows) {
    await invalidateInventoryCache(row.store_id, row.product_id);
    emitInventoryUpdate({
      storeId: row.store_id,
      productId: row.product_id,
      quantity: row.quantity,
      reservedQuantity: row.reserved_quantity,
      availableQuantity: row.quantity - row.reserved_quantity,
    });
  }

  return orderResult;
}

module.exports = { checkout };
