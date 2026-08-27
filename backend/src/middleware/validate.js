const { validationResult } = require('express-validator');
const { AppError } = require('../utils/errors');

/**
 * Runs after an array of express-validator chains. Collects all
 * validation errors and rejects with a consistent JSON error shape
 * instead of trusting anything the client claims to have validated.
 */
function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array().map((e) => `${e.path}: ${e.msg}`).join('; ');
    return next(new AppError(`Validation failed - ${details}`, 400, 'VALIDATION_ERROR'));
  }
  next();
}

module.exports = { handleValidation };
