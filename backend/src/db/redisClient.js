const { createClient } = require('redis');
const config = require('../config');

const redisClient = createClient({ url: config.redisUrl });

redisClient.on('error', (err) => {
  // eslint-disable-next-line no-console
  console.error('[redis] Client error (continuing without cache):', err.message);
});

let connected = false;

async function connectRedis() {
  if (!connected) {
    try {
      await redisClient.connect();
      connected = true;
      // eslint-disable-next-line no-console
      console.log('[redis] Connected');
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[redis] Failed to connect, caching disabled for now:', err.message);
    }
  }
  return redisClient;
}

/**
 * Safe cache getter — returns null on any Redis failure instead of
 * throwing, so the caller always falls back to PostgreSQL.
 */
async function safeGet(key) {
  try {
    if (!connected) return null;
    return await redisClient.get(key);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[redis] GET failed for ${key}:`, err.message);
    return null;
  }
}

async function safeSet(key, value, ttlSeconds) {
  try {
    if (!connected) return;
    await redisClient.set(key, value, { EX: ttlSeconds });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[redis] SET failed for ${key}:`, err.message);
  }
}

async function safeDel(key) {
  try {
    if (!connected) return;
    await redisClient.del(key);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[redis] DEL failed for ${key}:`, err.message);
  }
}

module.exports = { redisClient, connectRedis, safeGet, safeSet, safeDel };
