const userModel = require('../models/userModel');
const { hashPassword, verifyPassword } = require('../utils/password');
const { signToken } = require('../utils/jwt');
const { AppError } = require('../utils/errors');
const { query } = require('../db/pool');

async function register({ name, email, password }) {
  const existing = await userModel.findByEmail(email);
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_IN_USE');
  }

  const passwordHash = await hashPassword(password);
  // Public registration always creates a 'customer' — role escalation
  // must go through the admin API, never through the register endpoint.
  const user = await userModel.createUser({ name, email, passwordHash, role: 'customer' });

  await query('INSERT INTO carts (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [user.id]);

  const token = signToken(user);
  return { user, token };
}

async function login({ email, password }) {
  const user = await userModel.findByEmail(email);
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const token = signToken(user);
  const { password_hash, ...safeUser } = user;
  return { user: safeUser, token };
}

module.exports = { register, login };
