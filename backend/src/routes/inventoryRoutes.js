const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/inventoryController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.get('/', authenticate, authorize('admin'), controller.listAll);
router.get('/store/:storeId', authenticate, authorize('admin', 'store_manager'), controller.listForStore);
router.get('/product/:productId/availability', controller.availabilityForProduct);

router.post(
  '/',
  authenticate,
  authorize('admin'),
  [
    body('storeId').isInt({ min: 1 }).withMessage('storeId must be a positive integer'),
    body('productId').isInt({ min: 1 }).withMessage('productId must be a positive integer'),
    body('quantity').isInt({ min: 0 }).withMessage('Quantity must be a non-negative integer'),
  ],
  handleValidation,
  controller.upsert
);

router.put(
  '/:id',
  authenticate,
  authorize('admin', 'store_manager'),
  [body('quantity').isInt({ min: 0 }).withMessage('Quantity must be a non-negative integer')],
  handleValidation,
  controller.update
);

module.exports = router;
