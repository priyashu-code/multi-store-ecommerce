const orderModel = require('../models/orderModel');
const checkoutService = require('../services/checkoutService');
const orderService = require('../services/orderService');
const { AppError } = require('../utils/errors');

async function checkout(req, res, next) {
  try {
    const { shippingAddress, shippingLat, shippingLng } = req.body;
    const result = await checkoutService.checkout({
      userId: req.user.id,
      shippingAddress,
      shippingLat,
      shippingLng,
    });
    res.status(201).json({
      success: true,
      data: {
        order: result.order,
        fulfilledByStore: { id: result.store.id, name: result.store.name, distanceKm: result.store.distanceKm },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listMyOrders(req, res, next) {
  try {
    const orders = await orderModel.getOrdersForUser(req.user.id);
    res.json({ success: true, data: orders });
  } catch (err) {
    next(err);
  }
}

async function listOrders(req, res, next) {
  try {
    let orders;
    if (req.user.role === 'admin') {
      orders = await orderModel.getAllOrders();
    } else if (req.user.role === 'store_manager') {
      orders = await orderModel.getOrdersForStore(req.user.store_id);
    } else {
      orders = await orderModel.getOrdersForUser(req.user.id);
    }
    res.json({ success: true, data: orders });
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const order = await orderModel.getOrderById(req.params.id);
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    const isOwner = req.user.role === 'customer' && order.user_id === req.user.id;
    const isManagerForStore = req.user.role === 'store_manager' && order.store_id === req.user.store_id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isManagerForStore && !isAdmin) {
      throw new AppError('You do not have access to this order', 403, 'FORBIDDEN');
    }

    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const { status } = req.body;
    const order = await orderService.updateOrderStatus({
      orderId: req.params.id,
      newStatus: status,
      actingUser: req.user,
    });
    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
}

module.exports = { checkout, listMyOrders, listOrders, getOne, updateStatus };
