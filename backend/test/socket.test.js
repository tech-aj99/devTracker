const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const generateToken = require('../src/utils/generateToken');
const User = require('../src/models/User');
const {
  initSocket,
  getIO,
  emitToAdmins,
  emitToUser,
  emitToUsers,
} = require('../src/config/socket');

const adminId = '507f1f77bcf86cd799439001';
const userId = '507f1f77bcf86cd799439002';

test('socket emitter helpers safely no-op before initialization and emit to target rooms after initSocket', async (t) => {
  // Should not throw when io is not initialized
  assert.equal(getIO(), null);
  emitToAdmins('task:created', { title: 'No-op' });
  emitToUser(userId, 'task:assigned', { title: 'No-op' });
  emitToUsers([userId], 'project:assigned', { projectName: 'No-op' });

  const server = http.createServer();
  const io = initSocket(server);
  const originalUserFindById = User.findById;

  t.after(async () => {
    User.findById = originalUserFindById;
    await new Promise((resolve) => io.close(resolve));
  });

  // Verify socket auth middleware rejects missing/invalid tokens and accepts valid active users
  const middlewares = io._nsps.get('/')._fns;
  assert.ok(middlewares.length > 0);
  const authMiddleware = middlewares[0];

  await new Promise((resolve) => {
    authMiddleware({ handshake: { auth: {}, headers: {} } }, (err) => {
      assert.match(err.message, /missing token/);
      resolve();
    });
  });

  User.findById = () => ({
    select: async () => ({
      _id: userId,
      name: 'Raj',
      email: 'raj@example.com',
      role: 'user',
      status: 'active',
    }),
  });

  const validToken = generateToken(userId);
  const authedSocket = { handshake: { auth: { token: validToken }, headers: {} } };
  await new Promise((resolve, reject) => {
    authMiddleware(authedSocket, (err) => (err ? reject(err) : resolve()));
  });
  assert.equal(authedSocket.user._id, userId);
  assert.equal(authedSocket.user.role, 'user');

  // Verify emit helpers target role:admin and user:<id> rooms
  const emitted = [];
  const originalTo = io.to.bind(io);
  io.to = (room) => ({
    emit: (event, payload) => {
      emitted.push({ room, event, payload });
    },
  });

  emitToAdmins('task:updated', { title: 'Demo' });
  emitToUser(userId.toUpperCase(), 'task:assigned', { title: 'Demo' });
  emitToUsers([adminId, userId, userId], 'project:updated', { projectName: 'Alpha' });

  io.to = originalTo;

  assert.deepEqual(emitted, [
    { room: 'role:admin', event: 'task:updated', payload: { title: 'Demo' } },
    { room: `user:${userId}`, event: 'task:assigned', payload: { title: 'Demo' } },
    { room: `user:${adminId}`, event: 'project:updated', payload: { projectName: 'Alpha' } },
    { room: `user:${userId}`, event: 'project:updated', payload: { projectName: 'Alpha' } },
  ]);
});
