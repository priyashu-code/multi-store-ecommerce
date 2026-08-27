const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/storeController');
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
    body('address').trim().notEmpty().withMessage('Address is required'),
    body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Latitude must be between -90 and 90'),
    body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Longitude must be between -180 and 180'),
  ],
  handleValidation,
  controller.create
);

router.put(
  '/:id',
  authenticate,
  authorize('admin'),
  [
    body('latitude').optional().isFloat({ min: -90, max: 90 }),
    body('longitude').optional().isFloat({ min: -180, max: 180 }),
  ],
  handleValidation,
  controller.update
);

router.delete('/:id', authenticate, authorize('admin'), controller.remove);

module.exports = router;
