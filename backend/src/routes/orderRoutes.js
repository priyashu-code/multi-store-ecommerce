const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/checkout',
  authenticate,
  authorize('customer'),
  [
    body('shippingAddress').trim().notEmpty().withMessage('shippingAddress is required'),
    body('shippingLat').isFloat({ min: -90, max: 90 }).withMessage('shippingLat must be a valid latitude'),
    body('shippingLng').isFloat({ min: -180, max: 180 }).withMessage('shippingLng must be a valid longitude'),
  ],
  handleValidation,
  controller.checkout
);

router.get('/my', authenticate, authorize('customer'), controller.listMyOrders);
router.get('/', authenticate, authorize('admin', 'store_manager', 'customer'), controller.listOrders);
router.get('/:id', authenticate, controller.getOne);

router.patch(
  '/:id/status',
  authenticate,
  authorize('admin', 'store_manager'),
  [body('status').isIn(['SHIPPED', 'DELIVERED', 'CANCELLED']).withMessage('Invalid status value')],
  handleValidation,
  controller.updateStatus
);

module.exports = router;
