const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', controller.list);

router.patch(
  '/:id/role',
  [
    body('role').isIn(['customer', 'store_manager', 'admin']).withMessage('Invalid role'),
    body('storeId').optional({ nullable: true }).isInt({ min: 1 }),
  ],
  handleValidation,
  controller.assignRole
);

module.exports = router;
