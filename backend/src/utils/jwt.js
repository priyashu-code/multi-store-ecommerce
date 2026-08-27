const jwt = require('jsonwebtoken');
const config = require('../config');

/**
 * The JWT payload intentionally contains only the user id. Role and
 * other authorization-relevant data are ALWAYS re-fetched from the
 * database on each authenticated request rather than trusted from the
 * token or the client, so that a role change or deactivation takes
 * effect immediately rather than only after the token expires.
 */
function signToken(user) {
  return jwt.sign({ sub: user.id }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

module.exports = { signToken, verifyToken };
