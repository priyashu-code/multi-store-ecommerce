const productModel = require('../models/productModel');
const { AppError } = require('../utils/errors');

async function list(req, res, next) {
  try {
    const { search } = req.query;
    const products = await productModel.listProducts({ search });
    res.json({ success: true, data: products });
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const product = await productModel.getProductById(req.params.id);
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    res.json({ success: true, data: product });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { name, description, sku, price, imageUrl } = req.body;
    const product = await productModel.createProduct({ name, description, sku, price, imageUrl });
    res.status(201).json({ success: true, data: product });
  } catch (err) {
    if (err.code === '23505') {
      return next(new AppError('A product with this SKU already exists', 409, 'SKU_IN_USE'));
    }
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { name, description, price, imageUrl } = req.body;
    const product = await productModel.updateProduct(req.params.id, { name, description, price, imageUrl });
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    res.json({ success: true, data: product });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const deleted = await productModel.deleteProduct(req.params.id);
    if (!deleted) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    res.json({ success: true, data: { id: deleted.id } });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getOne, create, update, remove };
