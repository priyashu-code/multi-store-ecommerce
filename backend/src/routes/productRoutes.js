const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/productController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getOne);

router.post(
  '/',
  authenticate,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('sku').trim().notEmpty().withMessage('SKU is required'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be a non-negative number'),
  ],
  handleValidation,
  controller.create
);

router.put(
  '/:id',
  authenticate,
  authorize('admin'),
  [body('price').optional().isFloat({ min: 0 }).withMessage('Price must be a non-negative number')],
  handleValidation,
  controller.update
);

router.delete('/:id', authenticate, authorize('admin'), controller.remove);

module.exports = router;
