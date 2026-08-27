const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { handleValidation } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 255 }).withMessage('Name must be 2-255 characters'),
    body('email').trim().isEmail().withMessage('Must be a valid email').normalizeEmail(),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters'),
  ],
  handleValidation,
  authController.register
);

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Must be a valid email').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  handleValidation,
  authController.login
);

router.get('/me', authenticate, authController.me);

module.exports = router;
