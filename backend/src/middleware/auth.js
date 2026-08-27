const { verifyToken } = require('../utils/jwt');
const userModel = require('../models/userModel');
const { AppError } = require('../utils/errors');

/**
 * Verifies the JWT, then re-fetches the user's current role/store from
 * PostgreSQL and attaches it to req.user. This ensures authorization
 * decisions are always based on live server-side identity data, never
 * on a role claim that could be stale or forged by the client.
 */
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new AppError('Authentication token missing or malformed', 401, 'UNAUTHENTICATED');
    }

    let payload;
    try {
      payload = verifyToken(token);
    } catch (err) {
      throw new AppError('Invalid or expired token', 401, 'INVALID_TOKEN');
    }

    const user = await userModel.findById(payload.sub);
    if (!user) {
      throw new AppError('User account no longer exists', 401, 'UNAUTHENTICATED');
    }

    req.user = user; // { id, name, email, role, store_id, created_at }
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * authorize('admin', 'store_manager') -> allows either role through.
 * Must run after `authenticate`.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Not authenticated', 401, 'UNAUTHENTICATED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions', 403, 'FORBIDDEN'));
    }
    next();
  };
}

module.exports = { authenticate, authorize };
