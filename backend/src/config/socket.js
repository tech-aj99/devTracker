const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('./env');
const User = require('../models/User');

let io = null;

const normalizeId = (id) => (id ? id.toString().toLowerCase() : '');

const extractSocketToken = (socket) => {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const header = socket.handshake.headers?.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
};

/**
 * Initialize Socket.IO with JWT authentication and role/user rooms.
 */
const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error('Unauthorized: missing token'));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id name email role status');
      if (!user || user.status === 'inactive') {
        return next(new Error('Unauthorized: user unavailable'));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Unauthorized: invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = normalizeId(socket.user._id);
    socket.join(`user:${userId}`);
    socket.join(`role:${socket.user.role}`);
  });

  return io;
};

const getIO = () => io;

const emitToAdmins = (event, payload) => {
  if (!io) return;
  io.to('role:admin').emit(event, payload);
};

const emitToUser = (userId, event, payload) => {
  const id = normalizeId(userId);
  if (!io || !id) return;
  io.to(`user:${id}`).emit(event, payload);
};

const emitToUsers = (userIds, event, payload) => {
  if (!io || !Array.isArray(userIds)) return;
  const uniqueIds = [...new Set(userIds.map(normalizeId).filter(Boolean))];
  uniqueIds.forEach((id) => io.to(`user:${id}`).emit(event, payload));
};

module.exports = {
  initSocket,
  getIO,
  emitToAdmins,
  emitToUser,
  emitToUsers,
};
