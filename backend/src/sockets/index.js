const { Server } = require('socket.io');
const { verifyToken } = require('../utils/jwt');
const userModel = require('../models/userModel');
const config = require('../config');

let io = null;

function storeRoom(storeId) {
  return `store:${storeId}`;
}

function initSockets(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: config.corsOrigin, credentials: true },
  });

  // Authenticate socket connections with the same JWT used for REST.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(); // allow anonymous customers to receive public updates
      const payload = verifyToken(token);
      const user = await userModel.findById(payload.sub);
      socket.user = user || null;
      next();
    } catch (err) {
      next(); // treat as anonymous rather than hard-failing the connection
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;

    // Store managers join a room scoped to their own store so they
    // only receive updates relevant to them.
    if (user?.role === 'store_manager' && user.store_id) {
      socket.join(storeRoom(user.store_id));
    }
    // Admins join every store's room to see everything.
    if (user?.role === 'admin') {
      socket.join('admins');
    }

    socket.on('disconnect', () => {
      /* no-op, socket.io cleans up rooms automatically */
    });
  });

  return io;
}

function getIo() {
  if (!io) throw new Error('Socket.io has not been initialized yet');
  return io;
}

/** Emit an inventory update to the relevant store room and to admins. */
function emitInventoryUpdate({ storeId, productId, quantity, reservedQuantity, availableQuantity }) {
  if (!io) return;
  const payload = { storeId, productId, quantity, reservedQuantity, availableQuantity };
  io.to(storeRoom(storeId)).emit('inventory:updated', payload);
  io.to('admins').emit('inventory:updated', payload);
}

/** Emit an order update to the store that owns it and to admins. */
function emitOrderUpdate({ storeId, order }) {
  if (!io) return;
  io.to(storeRoom(storeId)).emit('order:updated', order);
  io.to('admins').emit('order:updated', order);
}

module.exports = { initSockets, getIo, emitInventoryUpdate, emitOrderUpdate };
