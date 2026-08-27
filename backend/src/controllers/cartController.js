const cartModel = require('../models/cartModel');
const productModel = require('../models/productModel');
const { AppError } = require('../utils/errors');

async function getCart(req, res, next) {
  try {
    const cart = await cartModel.getOrCreateCart(req.user.id);
    const items = await cartModel.getCartItems(cart.id);
    res.json({ success: true, data: { cartId: cart.id, items } });
  } catch (err) {
    next(err);
  }
}

async function addItem(req, res, next) {
  try {
    const { productId, quantity } = req.body;

    const product = await productModel.getProductById(productId);
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    const cart = await cartModel.getOrCreateCart(req.user.id);
    await cartModel.addOrUpdateItem(cart.id, productId, quantity);
    const items = await cartModel.getCartItems(cart.id);
    res.status(201).json({ success: true, data: { cartId: cart.id, items } });
  } catch (err) {
    next(err);
  }
}

async function updateItem(req, res, next) {
  try {
    const { quantity } = req.body;
    const cart = await cartModel.getOrCreateCart(req.user.id);
    const updated = await cartModel.updateItemQuantity(req.params.id, cart.id, quantity);
    if (!updated) throw new AppError('Cart item not found', 404, 'CART_ITEM_NOT_FOUND');
    const items = await cartModel.getCartItems(cart.id);
    res.json({ success: true, data: { cartId: cart.id, items } });
  } catch (err) {
    next(err);
  }
}

async function removeItem(req, res, next) {
  try {
    const cart = await cartModel.getOrCreateCart(req.user.id);
    const removed = await cartModel.removeItem(req.params.id, cart.id);
    if (!removed) throw new AppError('Cart item not found', 404, 'CART_ITEM_NOT_FOUND');
    const items = await cartModel.getCartItems(cart.id);
    res.json({ success: true, data: { cartId: cart.id, items } });
  } catch (err) {
    next(err);
  }
}

module.exports = { getCart, addItem, updateItem, removeItem };
