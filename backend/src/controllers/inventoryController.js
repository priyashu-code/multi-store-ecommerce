const inventoryModel = require('../models/inventoryModel');
const inventoryService = require('../services/inventoryService');
const inventoryCacheService = require('../services/inventoryCacheService');
const { AppError } = require('../utils/errors');

async function listAll(req, res, next) {
  try {
    const rows = await inventoryModel.listAllInventory();
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function listForStore(req, res, next) {
  try {
    const storeId = parseInt(req.params.storeId, 10);

    if (req.user.role === 'store_manager' && req.user.store_id !== storeId) {
      throw new AppError('You cannot view another store\'s inventory', 403, 'FORBIDDEN');
    }

    const { search } = req.query;
    const rows = await inventoryModel.getInventoryForStore(storeId, { search });
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

/** Cache-through product availability, used by the product detail page. */
async function availabilityForProduct(req, res, next) {
  try {
    const productId = parseInt(req.params.productId, 10);
    const data = await inventoryCacheService.getProductAvailability(productId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

/** Admin-only: create or set inventory for a store/product pair that doesn't have a row yet. */
async function upsert(req, res, next) {
  try {
    const { storeId, productId, quantity } = req.body;
    const row = await inventoryModel.upsertInventory(storeId, productId, quantity);

    await inventoryCacheService.invalidateInventoryCache(storeId, productId);

    res.status(201).json({ success: true, data: row });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const inventoryId = parseInt(req.params.id, 10);
    const { quantity } = req.body;

    const target = await inventoryModel.getInventoryById(inventoryId);
    if (!target) throw new AppError('Inventory row not found', 404, 'INVENTORY_NOT_FOUND');

    const updated = await inventoryService.setStockQuantity({
      storeId: target.store_id,
      productId: target.product_id,
      quantity,
      actingUser: req.user,
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = { listAll, listForStore, availabilityForProduct, upsert, update };
