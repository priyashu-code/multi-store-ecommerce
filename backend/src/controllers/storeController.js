const storeModel = require('../models/storeModel');
const { AppError } = require('../utils/errors');

async function list(req, res, next) {
  try {
    const stores = await storeModel.listStores();
    res.json({ success: true, data: stores });
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const store = await storeModel.getStoreById(req.params.id);
    if (!store) throw new AppError('Store not found', 404, 'STORE_NOT_FOUND');
    res.json({ success: true, data: store });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { name, address, latitude, longitude } = req.body;
    const store = await storeModel.createStore({ name, address, latitude, longitude });
    res.status(201).json({ success: true, data: store });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { name, address, latitude, longitude } = req.body;
    const store = await storeModel.updateStore(req.params.id, { name, address, latitude, longitude });
    if (!store) throw new AppError('Store not found', 404, 'STORE_NOT_FOUND');
    res.json({ success: true, data: store });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const deleted = await storeModel.deleteStore(req.params.id);
    if (!deleted) throw new AppError('Store not found', 404, 'STORE_NOT_FOUND');
    res.json({ success: true, data: { id: deleted.id } });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getOne, create, update, remove };
