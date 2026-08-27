const express = require('express');
const controller = require('../controllers/statsController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, authorize('admin'), controller.getStats);

module.exports = router;
