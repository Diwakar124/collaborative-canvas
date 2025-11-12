// server/rooms.js
// Simple room manager: tracks clients, history, nextOpId, users
const rooms = new Map();

function ensureRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      clients: new Set(),      // Set of socket ids (or socket objects)
      history: [],             // ordered ops: {opId,userId,color,width,points,ts,active}
      nextOpId: 1,
      users: new Map()         // userId -> { userId, name, color }
    });
  }
  return rooms.get(roomId);
}

function addUser(roomId, user) {
  const r = ensureRoom(roomId);
  r.users.set(user.userId, user);
}

function removeUser(roomId, userId) {
  const r = ensureRoom(roomId);
  r.users.delete(userId);
}

function addClient(roomId, socket) {
  const r = ensureRoom(roomId);
  r.clients.add(socket);
}

function removeClient(roomId, socket) {
  const r = ensureRoom(roomId);
  r.clients.delete(socket);
}

function pushOp(roomId, op) {
  const r = ensureRoom(roomId);
  op.opId = r.nextOpId++;
  r.history.push(op);
  return op;
}

function updateOpActive(roomId, opId, active) {
  const r = ensureRoom(roomId);
  const op = r.history.find(o => o.opId === opId);
  if (op) op.active = active;
  return op;
}

function findLastActiveOp(roomId) {
  const r = ensureRoom(roomId);
  for (let i = r.history.length - 1; i >= 0; --i) {
    if (r.history[i].active) return r.history[i];
  }
  return null;
}

function findLastInactiveOp(roomId) {
  const r = ensureRoom(roomId);
  for (let i = r.history.length - 1; i >= 0; --i) {
    if (!r.history[i].active) return r.history[i];
  }
  return null;
}

module.exports = {
  ensureRoom, addUser, removeUser, addClient, removeClient,
  pushOp, updateOpActive, findLastActiveOp, findLastInactiveOp
};
