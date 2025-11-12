// server/server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const rooms = require('./rooms');
const { makeOp } = require('./drawing-state');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { /* CORS etc if needed */ });

const PORT = process.env.PORT || 3000;

// serve static client
app.use(express.static(path.join(__dirname, '..', 'client')));

io.on('connection', (socket) => {
  console.log('socket connected', socket.id);

  // Expect a join with roomId & user info
  socket.on('join', ({ roomId = 'room1', userId, name, color }) => {
    socket.data.roomId = roomId;
    socket.data.userId = userId || ('u-' + Math.random().toString(36).slice(2,8));
    socket.data.name = name || socket.data.userId;
    socket.data.color = color || randomColor();

    // join socket.io room for easy broadcast
    socket.join(roomId);

    // register on server rooms
    rooms.addClient(roomId, socket);
    rooms.addUser(roomId, { userId: socket.data.userId, name: socket.data.name, color: socket.data.color });

    // send ack + full history
    const r = rooms.ensureRoom(roomId);
    socket.emit('joined', { roomId, userId: socket.data.userId, name: socket.data.name, color: socket.data.color, users: Array.from(r.users.values()) });
    socket.emit('history_sync', { ops: r.history });

    // announce others
    socket.to(roomId).emit('user_join', { userId: socket.data.userId, name: socket.data.name, color: socket.data.color });
    console.log(`user ${socket.data.userId} joined ${roomId}`);
  });

  // live stroke partial points (batched)
  socket.on('stroke_point', ({ tempId, points, color, width, userId }) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;
    // broadcast partial to others
    socket.to(roomId).emit('live_points', { tempId, points, color, width, userId });
  });

  // finalize stroke
  socket.on('stroke_end', ({ tempId, points, color, width, userId }) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;
    const op = makeOp({ userId, color, width, points });
    const committed = rooms.pushOp(roomId, op); // assigns opId
    // broadcast finalized op (server authoritative)
    io.to(roomId).emit('stroke', { op: committed, tempId });
  });

  // cursor (throttled client-side)
  socket.on('cursor', ({ x, y, userId }) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;
    socket.to(roomId).emit('cursor', { x, y, userId });
  });

  // Undo - global last active by default
  socket.on('undo', ({ userId }) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;
    const last = rooms.findLastActiveOp(roomId);
    if (!last) return;
    rooms.updateOpActive(roomId, last.opId, false);
    io.to(roomId).emit('op_update', { opId: last.opId, active: false, by: userId, reason: 'undo' });
  });

  // Redo - re-activate most recently undone
  socket.on('redo', ({ userId }) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;
    const undone = rooms.findLastInactiveOp(roomId);
    if (!undone) return;
    rooms.updateOpActive(roomId, undone.opId, true);
    io.to(roomId).emit('op_update', { opId: undone.opId, active: true, by: userId, reason: 'redo' });
  });

  socket.on('disconnect', () => {
    const roomId = socket.data.roomId;
    const userId = socket.data.userId;
    if (roomId && userId) {
      rooms.removeClient(roomId, socket);
      rooms.removeUser(roomId, userId);
      socket.to(roomId).emit('user_leave', { userId });
    }
    console.log('socket disconnected', socket.id);
  });
});

function randomColor() {
  // simple palette
  const palette = ['#e6194b','#3cb44b','#ffe119','#4363d8','#f58231','#911eb4','#46f0f0','#f032e6'];
  return palette[Math.floor(Math.random()*palette.length)];
}

server.listen(PORT, () => {
  console.log('Server listening on', PORT);
});
