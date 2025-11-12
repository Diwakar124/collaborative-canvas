// client/websocket.js
const socket = io();

// small helper to emit safely after connect
function send(type, payload) {
  socket.emit(type, payload);
}
