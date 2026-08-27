const { safeGet, safeSet, safeDel } = require('../db/redisClient');
const inventoryModel = require('../models/inventoryModel');
const config = require('../config');

const productKey = (productId) => `inventory:product:${productId}`;
const storeProductKey = (storeId, productId) => `inventory:store:${storeId}:product:${productId}`;

/**
 * Cache-aside read for "which stores have this product and how much".
 * Redis is only ever used to short-circuit a read; PostgreSQL is
 * always the source of truth and the checkout path never trusts this
 * cached value for reservation decisions.
 */
async function getProductAvailability(productId) {
  const cached = await safeGet(productKey(productId));
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {
      // fall through to DB on corrupt cache entry
    }
  }

  const rows = await inventoryModel.getInventoryForProduct(productId);
  const payload = rows.map((r) => ({
    storeId: r.store_id,
    storeName: r.store_name,
    latitude: r.latitude,
    longitude: r.longitude,
    quantity: r.quantity,
    reservedQuantity: r.reserved_quantity,
    availableQuantity: r.available_quantity,
  }));

  await safeSet(productKey(productId), JSON.stringify(payload), config.cacheTtlSeconds);
  return payload;
}

/**
 * Invalidate (rather than write-through) the cache for a given
 * store+product pair, plus the aggregate product-level cache, any
 * time the authoritative PostgreSQL inventory row changes. The next
 * read will repopulate from PostgreSQL.
 */
async function invalidateInventoryCache(storeId, productId) {
  await Promise.all([
    safeDel(storeProductKey(storeId, productId)),
    safeDel(productKey(productId)),
  ]);
}

module.exports = { getProductAvailability, invalidateInventoryCache };
