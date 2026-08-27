const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/cartController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, authorize('customer'));

router.get('/', controller.getCart);

router.post(
  '/items',
  [
    body('productId').isInt({ min: 1 }).withMessage('productId must be a positive integer'),
    body('quantity').isInt({ min: 1 }).withMessage('quantity must be a positive integer'),
  ],
  handleValidation,
  controller.addItem
);

router.put(
  '/items/:id',
  [body('quantity').isInt({ min: 1 }).withMessage('quantity must be a positive integer')],
  handleValidation,
  controller.updateItem
);

router.delete('/items/:id', controller.removeItem);

module.exports = router;
